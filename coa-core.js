/* Pure algorithms behind the Computer Organization simulators. No DOM, testable with node. */
(function (root) {
  /* ---------- integers ---------- */
  const range = (n) => [-(2 ** (n - 1)), 2 ** (n - 1) - 1];
  function toBits(v, n) { // two's complement bit string of v in n bits (v must fit or is wrapped)
    const m = 2 ** n; return (((v % m) + m) % m).toString(2).padStart(n, "0");
  }
  function fromBits(b) { // two's complement value of a bit string
    const n = b.length, u = parseInt(b, 2);
    return b[0] === "1" ? u - 2 ** n : u;
  }
  function reps(v, n) { // sign-magnitude, 1's and 2's complement of v in n bits (null if not representable)
    const smR = 2 ** (n - 1) - 1;
    const sm = Math.abs(v) <= smR ? (v < 0 ? "1" : "0") + Math.abs(v).toString(2).padStart(n - 1, "0") : null;
    const oc = Math.abs(v) <= smR ? (v < 0 ? toBits(-v, n).replace(/./g, (c) => (c === "0" ? "1" : "0")) : toBits(v, n)) : null;
    const [lo, hi] = range(n);
    const tc = v >= lo && v <= hi ? toBits(v, n) : null;
    return { sm, oc, tc };
  }
  function addOverflow(a, b, n) { // a, b: bit strings; returns sum bits, carry out, overflow flag
    const u = parseInt(a, 2) + parseInt(b, 2), sum = toBits(u, n), carry = u >= 2 ** n ? 1 : 0;
    const ov = a[0] === b[0] && sum[0] !== a[0];
    return { sum, carry, ov, exact: fromBits(a) + fromBits(b) };
  }

  /* ---------- IEEE 754 single precision ---------- */
  function decode(hex) {
    const h = hex.replace(/^0x/i, "").padStart(8, "0").slice(-8);
    const bits = parseInt(h, 16).toString(2).padStart(32, "0");
    const s = +bits[0], e = parseInt(bits.slice(1, 9), 2), f = bits.slice(9);
    const fv = parseInt(f, 2) / 2 ** 23;
    let kind, value;
    if (e === 255) { kind = fv ? "NaN" : "infinity"; value = fv ? NaN : (s ? -Infinity : Infinity); }
    else if (e === 0) { kind = fv ? "denormal" : "zero"; value = (s ? -1 : 1) * fv * 2 ** -126; }
    else { kind = "normal"; value = (s ? -1 : 1) * (1 + fv) * 2 ** (e - 127); }
    return { hex: "0x" + h.toUpperCase(), bits, s, e, f, kind, value, unbiased: e === 0 ? -126 : e - 127 };
  }
  function encode(x) {
    const buf = new DataView(new ArrayBuffer(4));
    buf.setFloat32(0, x);
    return decode(buf.getUint32(0).toString(16));
  }

  /* ---------- Booth's algorithm ---------- */
  function booth(q) { // q: multiplier bit string. Pairs (Q_i, Q_{i-1}) from the LSB with Q_{-1} = 0
    const b = q.replace(/\s/g, "") + "0", ops = [];
    for (let i = b.length - 1; i >= 1; i--) {
      const pair = b[i - 1] + b[i];
      ops.push({ bit: b.length - 1 - i, pair, op: pair === "10" ? "sub" : pair === "01" ? "add" : "shift" });
    }
    return { ops, adds: ops.filter((o) => o.op === "add").length, subs: ops.filter((o) => o.op === "sub").length };
  }

  /* ---------- Cache ---------- */
  const lg = (x) => Math.log2(x);
  function split(addrBits, cacheBytes, blockBytes, ways) { // ways = 0 for fully associative
    const offset = lg(blockBytes), lines = cacheBytes / blockBytes;
    const sets = ways ? lines / ways : 1, index = lg(sets);
    return { offset, index, tag: addrBits - index - offset, lines, sets, tagStore: (addrBits - index - offset) * lines };
  }
  /* blocks: list of block numbers (or byte addresses with blockBytes); sets x ways, LRU */
  function simulate(addrs, sets, ways, blockBytes = 1) {
    const cache = Array.from({ length: sets }, () => []); // each: [{blk, last}]
    let hits = 0;
    const steps = addrs.map((a, t) => {
      const blk = Math.floor(a / blockBytes), set = blk % sets, lines = cache[set];
      const f = lines.find((l) => l.blk === blk);
      let victim = null;
      if (f) { f.last = t; hits++; }
      else {
        if (lines.length >= ways) { const v = lines.reduce((x, y) => (y.last < x.last ? y : x)); victim = v.blk; lines.splice(lines.indexOf(v), 1); }
        lines.push({ blk, last: t });
      }
      return { addr: a, blk, set, tag: Math.floor(blk / sets), hit: !!f, victim, state: cache.map((s) => s.map((l) => l.blk)) };
    });
    return { steps, hits, misses: addrs.length - hits };
  }

  /* ---------- 5-stage pipeline (IF ID EX MEM WB), in order, no structural hazards ----------
     instrs: [{op, d, s: [srcs]}]; op "lw" produces its result after MEM, others after EX.
     Without forwarding a value can be read in ID in the same cycle it is written in WB (split register file).
     With forwarding: ALU result -> next EX; load result -> EX after the load's MEM (one bubble for load-use). */
  function pipeline(instrs, fwd) {
    const rows = [];
    instrs.forEach((ins, i) => {
      const prev = rows[i - 1];
      const IF = prev ? prev.ID : 1; // enters IF when the instruction ahead enters ID; stays there while it stalls
      const ID = prev ? Math.max(IF + 1, prev.EX) : IF + 1;
      let EX = Math.max(ID + 1, prev ? prev.EX + 1 : 0);
      let why = null;
      ins.s.forEach((r) => {
        for (let j = i - 1; j >= 0; j--) {
          if (instrs[j].d !== r) continue;
          const p = rows[j];
          const need = fwd ? (instrs[j].op === "lw" ? p.MEM + 1 : p.EX + 1) : p.WB + 1;
          if (need > EX) { EX = need; why = `${r} from I${j + 1}`; }
          break;
        }
      });
      rows.push({ IF, ID, EX, MEM: EX + 1, WB: EX + 2, stall: EX - ID - 1, why });
    });
    const n = instrs.length, total = rows.length ? rows[n - 1].WB : 0;
    return { rows, total, ideal: n ? 5 + n - 1 : 0, stalls: total - (n ? 5 + n - 1 : 0) };
  }
  /* RAW / WAR / WAW between pairs (i < j), ignoring pairs separated by another write of the same register */
  function deps(instrs) {
    const out = [];
    const cut = (r, i, j) => instrs.slice(i + 1, j).some((k) => k.d === r);
    for (let i = 0; i < instrs.length; i++) for (let j = i + 1; j < instrs.length; j++) {
      const a = instrs[i], b = instrs[j];
      if (b.s.includes(a.d) && !cut(a.d, i, j)) out.push({ type: "RAW", i, j, r: a.d });
      if (a.s.includes(b.d) && !cut(b.d, i, j)) out.push({ type: "WAR", i, j, r: b.d });
      if (a.d === b.d && !cut(a.d, i, j)) out.push({ type: "WAW", i, j, r: a.d });
    }
    return out;
  }

  const api = { range, toBits, fromBits, reps, addOverflow, decode, encode, booth, split, simulate, pipeline, deps };
  if (typeof module !== "undefined") module.exports = api;
  root.COA = api;
})(typeof window !== "undefined" ? window : globalThis);
