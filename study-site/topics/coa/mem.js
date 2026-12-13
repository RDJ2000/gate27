TOPICS.push({
  id: "coa-mem", subject: "coa",
  name: "Memory hierarchy",
  short: "Hierarchy",
  color: "red",
  what: "Why memory is built as layers of small-fast and big-slow storage, how to compute average access time and memory stalls, and how main memory is built from chips and interleaved.",

  idea: `<div class="two"><div class="idea">
    <p>You keep today's notes on your desk, this term's books on a shelf, and everything else in the library. You rarely walk to the library because what you need next is usually what you just used (<b>temporal locality</b>) or right next to it (<b>spatial locality</b>).</p>
    <p>Computers do the same: <b>registers → cache → main memory → disk</b>. Each level is bigger, cheaper per byte and slower than the one above. Because of locality, most accesses are satisfied near the top, so the whole system feels almost as fast as the top level and almost as large as the bottom.</p>
  </div><div>
    <div class="f">AMAT = hit time + miss rate × miss penalty
two levels:
AMAT = t1 + m1 × (t2 + m2 × t_mem)</div>
    <div class="analogy">Every cache and memory-time question is this one formula applied carefully; the only traps are which times already include the others.</div>
  </div></div>`,

  deep: [
    { name: "Locality of reference",
      what: "<b>Temporal locality</b>: an item used now is likely to be used again soon (loop variables, the code of a loop). <b>Spatial locality</b>: items near one just used are likely to be used soon (array elements, sequential instructions).",
      why: "It is the only reason a small fast memory can serve most accesses. Without locality, caching would not help.",
      how: "Caches exploit temporal locality by keeping recently used data, and spatial locality by fetching whole blocks of neighbouring bytes on a miss.",
      when: "Access patterns decide hit rates: walking an array in the order it is stored (row-major in C) has good spatial locality; walking it column by column may miss on every access." },
    { name: "Levels of the hierarchy",
      what: "Registers (bytes, < 1 ns), caches L1/L2/L3 (KB–MB, SRAM, ~1–20 ns), main memory (GB, DRAM, ~50–100 ns), secondary storage (SSD/disk, TB, µs–ms).",
      why: "No single technology is fast, large and cheap at once. Layering gives the speed of the top with the capacity of the bottom.",
      how: "Data moves between adjacent levels in fixed units: words between registers and cache, blocks (lines) between cache and memory, pages between memory and disk. Usually each level holds a subset of the one below (<b>inclusion</b>).",
      when: "If a TLB hit gives the frame number but the cache misses, the word is still in main memory: TLB entries only exist for resident pages.",
      gate: ["2022-q38"] },
    { name: "Average memory access time (AMAT), one level",
      what: "The expected time for one memory access when some accesses hit the cache and some miss.",
      why: "It is the single number that tells you whether a change (bigger cache, faster cache, better hit rate) helps.",
      how: `<p>Two conventions, and questions use both:</p><ul><li><b>Hierarchical (look-through)</b>: every access first tries the cache; a miss then pays the penalty on top: AMAT = t<sub>c</sub> + (1 − h) × t<sub>m</sub>.</li><li><b>Simultaneous (look-aside)</b>: cache and memory are accessed in parallel, or the given miss time already includes the cache check: AMAT = h × t<sub>c</sub> + (1 − h) × t<sub>m</sub>.</li></ul>`,
      when: "\"Miss penalty\" means extra time on a miss → hierarchical form. \"Access time of memory including the cache miss\" means the total time of a miss → weighted form. Trade-off questions: set the new AMAT ≤ the old one and solve for the hit rate.",
      f: "hierarchical  AMAT = t_c + (1 − h) · penalty\nweighted      AMAT = h · t_c + (1 − h) · t_miss",
      gate: ["2022-q33"] },
    { name: "Multi-level caches",
      what: "A small, very fast L1 backed by a larger, slower L2 (and often L3) before main memory.",
      why: "One cache cannot be both large (high hit rate) and fast (short hit time). Two levels give a fast L1 and a big L2 to catch most L1 misses.",
      how: `<p>Nest the formula: AMAT = t<sub>1</sub> + m<sub>1</sub>(t<sub>2</sub> + m<sub>2</sub> × t<sub>mem</sub>), where m<sub>2</sub> is L2's <b>local</b> miss rate (misses / accesses that reach L2).</p><p>If times are given as total times per outcome: AMAT = h<sub>1</sub>t<sub>1</sub> + (1 − h<sub>1</sub>)h<sub>2</sub>t<sub>2</sub> + (1 − h<sub>1</sub>)(1 − h<sub>2</sub>)t<sub>mem</sub>.</p>`,
      when: "<b>Global miss rate</b> of L2 = m<sub>1</sub> × m<sub>2</sub> (fraction of all accesses that go to memory). Read whether hit rates are local or global, and whether times include the levels above.",
      f: "AMAT = t1 + m1 · (t2 + m2 · t_mem)        (penalties, local miss rates)\nAMAT = h1·t1 + (1−h1)·h2·t2 + (1−h1)(1−h2)·t_mem   (total times)",
      gate: ["2025-cs1-q53", "2025-cs2-q55"] },
    { name: "Memory stalls and effective CPI",
      what: "Cycles the processor waits for memory, added to the ideal CPI.",
      why: "It connects cache behaviour to program speed: a 2% miss rate with a 100-cycle penalty adds 2 cycles to every instruction fetch.",
      how: "Every instruction makes one instruction fetch; a fraction f of instructions (loads/stores) make one data access. Stall cycles per instruction = (I-miss rate × penalty) + f × (D-miss rate × penalty).",
      when: "Speedup with a perfect cache = CPI with stalls / ideal CPI. Don't forget that the data term is weighted by the fraction of memory instructions.",
      f: "CPI = CPI_ideal + m_I · P + f_mem · m_D · P",
      gate: ["2024-cs1-q56"] },
    { name: "SRAM and DRAM",
      what: "<b>SRAM</b>: each bit is a flip-flop (about 6 transistors); fast, no refresh, expensive, used for caches. <b>DRAM</b>: each bit is a capacitor plus one transistor; dense and cheap, slower, used for main memory.",
      why: "The density difference is why main memory is DRAM and caches are SRAM.",
      how: "A DRAM capacitor leaks, so every row must be <b>refreshed</b> (read and rewritten) every few milliseconds. DRAM addresses are sent in two halves (row, then column) on the same pins. Reads are destructive and the row is written back.",
      when: "Refresh time is lost bandwidth: refresh overhead = time spent refreshing all rows / refresh interval." },
    { name: "Building memory from chips",
      what: "Combining smaller chips (each W words × b bits) into a memory of N words × B bits.",
      why: "Memory systems are always built this way, and the address decoding decides where each chip appears in the address space.",
      how: `<ul><li>Chips side by side extend the <b>word width</b>: B / b chips per row, sharing the same address lines.</li><li>Rows of chips extend the <b>capacity</b>: N / W rows, selected by a decoder on the high address bits.</li><li>Total chips = (N / W) × (B / b). Address lines = log<sub>2</sub> N: log<sub>2</sub> W go to every chip, the rest to the decoder.</li></ul>`,
      when: "Which address bits drive the chip-select decoder decides the address of each chip's location 0. If the decoder uses middle bits (e.g. IA4, IA3), chip k starts at k × 2<sup>3</sup>, not k × 1024: consecutive small blocks of addresses rotate across chips.",
      f: "chips = (N / W) × (B / b)     decoder inputs = log2(N / W)",
      gate: ["2023-q42"] },
    { name: "Memory interleaving",
      what: "Splitting memory into several independent modules that can work in parallel. <b>Low-order interleaving</b>: the low address bits select the module, so consecutive words lie in different modules. <b>High-order</b>: the high bits select the module, so each module holds a contiguous range.",
      why: "A single DRAM module is busy for a whole cycle per access; with k modules accessed in an overlapped way, a block of k consecutive words can be fetched in about the time of one access plus k transfers.",
      how: "Low-order, k modules: module = address mod k, offset within module = address div k. Fetching a cache block of k words starts all k modules together.",
      when: "Low-order interleaving speeds up sequential access (cache line fills). High-order interleaving does not, but lets modules be added or fail independently." },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Average memory access time</h3>
      <div class="row"><label for="am-mode">Times are</label><select id="am-mode"><option value="pen">Hit time + miss penalty (hierarchical)</option><option value="tot">Total time of each outcome (weighted)</option></select>
        <label for="am-lv">Cache levels</label><select id="am-lv"><option>1</option><option selected>2</option></select></div>
      <div class="row" style="margin-top:8px"><label for="am-h1">L1 hit rate</label><input id="am-h1" type="number" step="0.01" min="0" max="1" value="0.9"><label for="am-t1">L1 time</label><input id="am-t1" type="number" step="any" value="1">
        <span class="row" id="am-l2"><label for="am-h2">L2 hit rate</label><input id="am-h2" type="number" step="0.01" min="0" max="1" value="0.8"><label for="am-t2">L2 time</label><input id="am-t2" type="number" step="any" value="10"></span>
        <label for="am-tm">Memory time</label><input id="am-tm" type="number" step="any" value="100"></div>
      <div class="stats" id="am-out"></div>
      <h3>Building memory from chips</h3>
      <div class="row"><label for="ch-n">Memory words</label><input id="ch-n" value="32K" style="width:7em"><label for="ch-b">Word bits</label><input id="ch-b" type="number" value="16">
        <label for="ch-w">Chip words</label><input id="ch-w" value="8K" style="width:7em"><label for="ch-cb">Chip bits</label><input id="ch-cb" type="number" value="8"></div>
      <div class="stats" id="ch-out"></div>
      <p class="mute small">Sample values. K = 2¹⁰, M = 2²⁰. Hit rates of L2 are local (fraction of L1 misses that hit L2).</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const run = () => {
        const two = g("#am-lv").value === "2", pen = g("#am-mode").value === "pen";
        g("#am-l2").style.display = two ? "" : "none";
        const h1 = +g("#am-h1").value, t1 = +g("#am-t1").value, h2 = two ? +g("#am-h2").value : 0, t2 = +g("#am-t2").value, tm = +g("#am-tm").value;
        let v, how;
        if (pen) { v = two ? t1 + (1 - h1) * (t2 + (1 - h2) * tm) : t1 + (1 - h1) * tm; how = two ? `${t1} + ${+(1 - h1).toFixed(4)} × (${t2} + ${+(1 - h2).toFixed(4)} × ${tm})` : `${t1} + ${+(1 - h1).toFixed(4)} × ${tm}`; }
        else { v = two ? h1 * t1 + (1 - h1) * h2 * t2 + (1 - h1) * (1 - h2) * tm : h1 * t1 + (1 - h1) * tm; how = two ? `${h1}×${t1} + ${+(1 - h1).toFixed(4)}×${h2}×${t2} + ${+(1 - h1).toFixed(4)}×${+(1 - h2).toFixed(4)}×${tm}` : `${h1}×${t1} + ${+(1 - h1).toFixed(4)}×${tm}`; }
        g("#am-out").innerHTML = `<div><span>AMAT</span><b class="big">${+v.toFixed(4)}</b><div class="small mute">${how}</div></div>${two ? `<div><span>Global miss rate (to memory)</span><b class="big">${+((1 - h1) * (1 - h2) * 100).toFixed(3)}%</b></div>` : ""}<div><span>Speedup over memory alone</span><b class="big">${+(tm / v).toFixed(2)}×</b></div>`;
      };
      const num = (s) => { const m = String(s).trim().match(/^([\d.]+)\s*([KMG]?)/i); if (!m) return NaN; return +m[1] * { "": 1, K: 2 ** 10, M: 2 ** 20, G: 2 ** 30 }[m[2].toUpperCase()]; };
      const chips = () => {
        const N = num(g("#ch-n").value), B = +g("#ch-b").value, W = num(g("#ch-w").value), b = +g("#ch-cb").value;
        if (!(N > 0 && W > 0 && B > 0 && b > 0)) return;
        const rows = Math.ceil(N / W), cols = Math.ceil(B / b);
        g("#ch-out").innerHTML = `<div><span>Chips</span><b class="big">${rows * cols}</b><div class="small mute">${rows} rows × ${cols} per row</div></div><div><span>Address lines</span><b class="big">${Math.log2(N)}</b></div><div><span>Lines to every chip</span><b class="big">${Math.log2(W)}</b></div><div><span>Decoder</span><b class="big">${rows > 1 ? Math.log2(rows) + "-to-" + rows : "none"}</b></div>`;
      };
      root.querySelectorAll("#am-mode,#am-lv,#am-h1,#am-t1,#am-h2,#am-t2,#am-tm").forEach((el) => el.addEventListener("input", run));
      root.querySelectorAll("#ch-n,#ch-b,#ch-w,#ch-cb").forEach((el) => el.addEventListener("input", chips));
      run(); chips();
    },
  },

  examples: [
    { title: "Same numbers, two conventions", q: "Cache access 10 ns, main memory 100 ns, hit rate 0.9. Find AMAT if (a) a miss checks the cache first and then goes to memory, (b) cache and memory are accessed in parallel.",
      steps: ["(a) Hierarchical: 10 + 0.1 × 100 = 20 ns.", "(b) Simultaneous: 0.9 × 10 + 0.1 × 100 = 9 + 10 = 19 ns."], ans: "20 ns and 19 ns. Switch the calculator's \"Times are\" option to see both." },
    { title: "Building a memory from chips", q: "A 32K × 16 memory is built from 8K × 8 chips. How many chips, address lines and what decoder?",
      steps: ["Width: 16 / 8 = 2 chips side by side per row.", "Capacity: 32K / 8K = 4 rows.", "Chips: 4 × 2 = 8. Address lines: log<sub>2</sub> 32K = 15; 13 go to every chip, 2 drive a 2-to-4 decoder selecting the row."], ans: "8 chips, 15 address lines, 2-to-4 decoder (the chip calculator's default)." },
    { title: "Speedup from a perfect cache", q: "Ideal CPI 1.5. Instruction-cache miss rate 3%, 30% of instructions are loads/stores with a 5% data-cache miss rate, miss penalty 50 cycles. Effective CPI and speedup with a perfect cache?",
      steps: ["Instruction stalls: 0.03 × 50 = 1.5 cycles per instruction.", "Data stalls: 0.3 × 0.05 × 50 = 0.75.", "CPI = 1.5 + 1.5 + 0.75 = 3.75. Speedup = 3.75 / 1.5."], ans: "CPI 3.75, speedup 2.5." },
  ],

  traps: [
    ["Penalty or total time?", "A \"miss penalty\" is added to the hit time; an \"access time including misses\" is the whole cost of that outcome. Mixing them gives a different answer."],
    ["Local vs global miss rate", "L2's local miss rate is per L2 access; global is per CPU access (m1 × m2)."],
    ["Weight data misses", "Only loads and stores access data: multiply the data-miss term by their fraction."],
    ["Chip count rounding", "Width and capacity multiply: 16K × 8 from 1K × 4 needs 16 × 2 = 32 chips, not 16."],
    ["Decoder on middle bits", "If chip select uses low or middle address bits, chips do not get contiguous 1K ranges."],
    ["Units", "Keep ns with ns and cycles with cycles; convert a clock rate to a cycle time first."],
  ],

  quiz: [
    { type: "nat", q: "Hit time 2 cycles, miss rate 5%, miss penalty 40 cycles. AMAT in cycles?", ans: 4, why: "2 + 0.05 × 40 = 4." },
    { type: "nat", q: "L1: 2 ns, miss rate 5%. L2: 15 ns, local miss rate 40%. Memory: 200 ns (penalties add up). AMAT in ns?", ans: 6.75, tol: 0.001, why: "2 + 0.05 × (15 + 0.4 × 200) = 2 + 0.05 × 95 = 6.75." },
    { type: "nat", q: "How many 1K × 4 chips are needed to build a 16K × 8 memory?", ans: 32, why: "16 rows × 2 per row." },
    { type: "mcq", q: "In low-order interleaving across 4 modules, consecutive words are:", opts: ["In the same module", "In different modules", "In alternate halves of one module", "Mapped by the high address bits"], ans: 1, why: "Module = address mod 4." },
    { type: "mcq", q: "A loop's running total variable being reused every iteration is an example of:", opts: ["Spatial locality", "Temporal locality", "Both equally", "Neither"], ans: 1, why: "The same item is reused over time." },
    { type: "mcq", q: "DRAM must be refreshed because:", opts: ["Its flip-flops lose state when read", "Its storage capacitors leak charge", "Its address lines are multiplexed", "It is slower than SRAM"], ans: 1, why: "Each bit is charge on a capacitor that leaks away within milliseconds." },
  ],
});
