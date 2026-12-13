/* Pure algorithms behind every simulator. No DOM here, so they can be tested with node (see test-core.mjs). */
(function (root) {
  const byArrival = (a, b) => a.at - b.at || a.idx - b.idx;

  /* ---------- CPU scheduling ----------
     procs: [{id, at, bt, pr}]  (pr: priority number)
     algo: fcfs | sjf | srtf | rr | prio | pprio
     opts: {q, lowIsHigh}
     Ties: earlier arrival, then lower index. A running process is never preempted by an equal one. */
  function schedule(procs, algo, opts = {}) {
    const q = Math.max(1, opts.q || 2);
    const lowIsHigh = opts.lowIsHigh !== false;
    const P = procs.map((p, idx) => ({ ...p, idx, rem: p.bt, start: null, ct: null }));
    const segs = [];
    const push = (id, s, e) => {
      if (e <= s) return;
      const last = segs[segs.length - 1];
      if (last && last.id === id && last.e === s) last.e = e;
      else segs.push({ id, s, e });
    };
    const prioKey = (p) => (lowIsHigh ? p.pr : -p.pr);
    let t = 0;
    const left = () => P.filter((p) => p.rem > 0);

    if (algo === "rr") {
      const order = [...P].sort(byArrival);
      let k = 0;
      const queue = [];
      const admit = (time) => { while (k < order.length && order[k].at <= time) queue.push(order[k++]); };
      admit(0);
      while (left().length) {
        if (!queue.length) { const nt = order[k].at; push(null, t, nt); t = nt; admit(t); continue; }
        const p = queue.shift();
        if (p.start === null) p.start = t;
        const run = Math.min(q, p.rem);
        push(p.id, t, t + run);
        t += run; p.rem -= run;
        admit(t); // arrivals during or exactly at the end of the slice join before the preempted process
        if (p.rem > 0) queue.push(p); else p.ct = t;
      }
    } else if (algo === "srtf" || algo === "pprio") {
      let cur = null;
      while (left().length) {
        const ready = P.filter((p) => p.rem > 0 && p.at <= t);
        if (!ready.length) { const nt = Math.min(...left().map((p) => p.at)); push(null, t, nt); t = nt; cur = null; continue; }
        const key = algo === "srtf" ? (p) => p.rem : prioKey;
        ready.sort((a, b) => key(a) - key(b) || byArrival(a, b));
        let p = ready[0];
        if (cur && cur.rem > 0 && key(cur) === key(p)) p = cur; // no preemption on a tie
        if (p.start === null) p.start = t;
        push(p.id, t, t + 1);
        p.rem -= 1; t += 1; cur = p;
        if (p.rem === 0) p.ct = t;
      }
    } else {
      while (left().length) {
        const ready = P.filter((p) => p.rem > 0 && p.at <= t);
        if (!ready.length) { const nt = Math.min(...left().map((p) => p.at)); push(null, t, nt); t = nt; continue; }
        if (algo === "sjf") ready.sort((a, b) => a.bt - b.bt || byArrival(a, b));
        else if (algo === "prio") ready.sort((a, b) => prioKey(a) - prioKey(b) || byArrival(a, b));
        else ready.sort(byArrival);
        const p = ready[0];
        p.start = t; push(p.id, t, t + p.bt); t += p.bt; p.rem = 0; p.ct = t;
      }
    }
    const rows = P.map((p) => ({ id: p.id, at: p.at, bt: p.bt, pr: p.pr, ct: p.ct, tat: p.ct - p.at, wt: p.ct - p.at - p.bt, rt: p.start - p.at }));
    const avg = (f) => rows.reduce((s, r) => s + r[f], 0) / rows.length;
    const busy = rows.reduce((s, r) => s + r.bt, 0);
    const end = Math.max(...rows.map((r) => r.ct));
    return { segs, rows, avg: { tat: avg("tat"), wt: avg("wt"), rt: avg("rt") }, util: busy / end, end };
  }

  /* ---------- Banker's algorithm ---------- */
  function safety(alloc, max, avail) {
    const n = alloc.length, m = avail.length;
    const need = alloc.map((r, i) => r.map((a, j) => max[i][j] - a));
    if (need.some((r) => r.some((x) => x < 0))) return { error: "Allocation exceeds Max for some process.", need };
    const work = [...avail];
    const done = Array(n).fill(false);
    const steps = [];
    let progress = true;
    while (progress) {
      progress = false;
      for (let i = 0; i < n; i++) {
        if (done[i]) continue;
        if (need[i].every((x, j) => x <= work[j])) {
          const before = [...work];
          for (let j = 0; j < m; j++) work[j] += alloc[i][j];
          done[i] = true; progress = true;
          steps.push({ i, before, after: [...work] });
        }
      }
    }
    return { need, safe: done.every(Boolean), seq: steps.map((s) => s.i), steps, stuck: done.map((d, i) => (d ? null : i)).filter((x) => x !== null) };
  }

  function request(alloc, max, avail, i, req) {
    const need = alloc.map((r, k) => r.map((a, j) => max[k][j] - a));
    if (req.some((x, j) => x > need[i][j])) return { granted: false, why: "Request is more than P" + i + " said it would ever need (Need). This is an error, not a wait." };
    if (req.some((x, j) => x > avail[j])) return { granted: false, why: "Not enough is available right now, so P" + i + " must wait." };
    const a2 = alloc.map((r, k) => (k === i ? r.map((x, j) => x + req[j]) : [...r]));
    const av2 = avail.map((x, j) => x - req[j]);
    const s = safety(a2, max, av2);
    return { granted: s.safe, why: s.safe ? "Pretend-grant leaves a safe state, so grant it." : "Pretend-grant leaves an unsafe state, so P" + i + " must wait.", after: s, alloc: a2, avail: av2 };
  }

  /* ---------- Page replacement ----------
     Optimal: evict the page used farthest in future; pages never used again go first, ties broken by the one loaded earliest. */
  function replace(refs, nf, algo) {
    const frames = [];
    const loaded = new Map(), used = new Map();
    const steps = [];
    let faults = 0;
    refs.forEach((pg, t) => {
      let hit = frames.includes(pg), victim = null, slot = frames.indexOf(pg);
      if (!hit) {
        faults++;
        if (frames.length < nf) { frames.push(pg); slot = frames.length - 1; }
        else {
          let vi;
          if (algo === "fifo") vi = argmin(frames, (f) => loaded.get(f));
          else if (algo === "lru") vi = argmin(frames, (f) => used.get(f));
          else {
            const nextUse = (f) => { const k = refs.indexOf(f, t + 1); return k < 0 ? Infinity : k; };
            vi = argmin(frames, (f) => [-nextUse(f), loaded.get(f)]);
          }
          victim = frames[vi]; loaded.delete(victim); frames[vi] = pg; slot = vi;
        }
        loaded.set(pg, t);
      }
      used.set(pg, t);
      steps.push({ pg, hit, victim, slot, frames: [...frames] });
    });
    return { steps, faults, hits: refs.length - faults };
  }
  function argmin(arr, key) {
    let best = 0, bk = key(arr[0]);
    for (let i = 1; i < arr.length; i++) { const k = key(arr[i]); if (cmp(k, bk) < 0) { best = i; bk = k; } }
    return best;
  }
  function cmp(a, b) {
    if (Array.isArray(a)) { for (let i = 0; i < a.length; i++) { const c = cmp(a[i], b[i]); if (c) return c; } return 0; }
    return a < b ? -1 : a > b ? 1 : 0;
  }

  /* ---------- Disk scheduling ----------
     dir: "up" (towards larger cylinders) or "down". max: largest cylinder number. */
  function disk(reqs, head, algo, dir = "up", max = 199) {
    let pending = [...reqs];
    const path = [head];
    let cur = head;
    const up = dir === "up";
    const go = (to) => { path.push(to); cur = to; };
    if (algo === "fcfs") pending.forEach(go);
    else if (algo === "sstf") {
      while (pending.length) {
        pending.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur) || (up ? b - a : a - b));
        go(pending.shift());
      }
    } else {
      const lo = pending.filter((r) => r < cur).sort((a, b) => b - a); // nearest first going down
      const hi = pending.filter((r) => r >= cur).sort((a, b) => a - b); // nearest first going up
      const first = up ? hi : lo, second = up ? lo : hi;
      first.forEach(go);
      if (second.length) {
        if (algo === "scan") { go(up ? max : 0); second.forEach(go); }
        else if (algo === "look") second.forEach(go);
        else if (algo === "cscan") { go(up ? max : 0); go(up ? 0 : max); [...second].reverse().forEach(go); }
        else if (algo === "clook") [...second].reverse().forEach(go);
      }
    }
    let total = 0, jump = 0;
    for (let i = 1; i < path.length; i++) {
      const d = Math.abs(path[i] - path[i - 1]);
      total += d;
      const isJump = (algo === "cscan" && ((path[i - 1] === max && path[i] === 0) || (path[i - 1] === 0 && path[i] === max)))
        || (algo === "clook" && i > 1 && (up ? path[i] < path[i - 1] : path[i] > path[i - 1]));
      if (isJump && !jump) jump = d;
    }
    return { path, total, jump };
  }

  /* ---------- Race explorer: every interleaving of two 3-step threads ---------- */
  function interleavings(a, b) {
    const out = [];
    const rec = (i, j, seq) => {
      if (i === a && j === b) { out.push(seq); return; }
      if (i < a) rec(i + 1, j, seq + "A");
      if (j < b) rec(i, j + 1, seq + "B");
    };
    rec(0, 0, "");
    return out;
  }

  /* ---------- Small helpers ---------- */
  const log2 = (x) => Math.log2(x);
  function human(bytes) {
    const u = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
    let i = 0, v = bytes;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return (Number.isInteger(v) ? v : +v.toFixed(2)) + " " + u[i];
  }
  function pow2(bytes) {
    const l = Math.log2(bytes);
    return Number.isInteger(l) ? "2^" + l : null;
  }

  const api = { schedule, safety, request, replace, disk, interleavings, human, pow2, log2 };
  if (typeof module !== "undefined") module.exports = api;
  root.OS = api;
})(typeof window !== "undefined" ? window : globalThis);
