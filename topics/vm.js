TOPICS.push({
  id: "vm",
  name: "Virtual memory",
  short: "Virtual memory",
  color: "blue",
  what: "Demand paging, page faults and their cost, FIFO / LRU / Optimal replacement, Belady's anomaly, thrashing and the working set.",

  idea: `<div class="two"><div class="idea">
    <p>Your desk holds three books; the rest stay on the library shelf. You fetch a book only when you need it (<b>demand paging</b>). Reaching for a book that is not on the desk is a <b>page fault</b>: a slow walk to the shelf.</p>
    <p>When the desk is full, one book must go back. <b>FIFO</b> returns the one that has been on the desk longest. <b>LRU</b> returns the one you have not opened for the longest time. <b>Optimal</b> returns the one you will not need for the longest time, which needs knowledge of the future, so it is only a yardstick.</p>
    <p>If your desk is too small for the books you keep switching between, you spend all day walking: <b>thrashing</b>.</p>
  </div><div>
    <div class="f">EAT = (1 − p) × m + p × (page-fault service time)</div>
    <div class="analogy">A fault costs milliseconds while a memory access costs nanoseconds, a gap of about 100,000×. Even one fault in 1,000 accesses makes memory look dozens of times slower.</div>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="pr-s">Reference string</label><input id="pr-s" value="2 3 2 1 5 2 4 5 3 2 5 2" style="flex:1 1 18em">
        <label for="pr-n">Frames</label><input id="pr-n" type="number" min="1" max="8" value="3"></div>
      <div class="row" id="pr-a" style="margin-top:10px" role="group" aria-label="Algorithm"><button data-a="fifo" class="on">FIFO</button><button data-a="lru">LRU</button><button data-a="opt">Optimal</button></div>
      <div class="stats" id="pr-st"></div>
      <div class="frames" id="pr-g"></div>
      <p class="mute small">Filled cell = page brought in on that reference. F = fault, H = hit. Optimal breaks ties (several pages never used again) by evicting the earliest loaded.</p>
      <h3>Faults as frames grow</h3>
      <div id="pr-b"></div>
      <div class="row" style="margin-top:8px"><button id="pr-bel">Load Belady's string</button></div>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let algo = "fifo";
      const refs = () => g("#pr-s").value.split(/[\s,]+/).filter((x) => x !== "").map((x) => (isNaN(+x) ? x : +x)).slice(0, 40);
      const run = () => {
        const R = refs(), n = Math.min(8, Math.max(1, +g("#pr-n").value || 1));
        if (!R.length) return;
        const r = OS.replace(R, n, algo);
        g("#pr-st").innerHTML = `<div><span>Page faults</span><b class="big">${r.faults}</b></div><div><span>Hits</span><b class="big">${r.hits}</b></div><div><span>Fault rate</span><b class="big">${Math.round((r.faults / R.length) * 100)}%</b></div>`;
        g("#pr-g").innerHTML = r.steps.map((s) => `<div class="col"><div class="ref">${s.pg}</div>${Array.from({ length: n }, (_, k) => `<div class="cell ${!s.hit && k === s.slot ? "new" : ""}">${s.frames[k] ?? ""}</div>`).join("")}<div class="m ${s.hit ? "hit" : "miss"}">${s.hit ? "H" : "F"}</div></div>`).join("");
        const rows = ["fifo", "lru", "opt"].map((a) => [a, Array.from({ length: 6 }, (_, k) => OS.replace(R, k + 1, a).faults)]);
        const max = Math.max(...rows.flatMap((x) => x[1]));
        g("#pr-b").innerHTML = rows.map(([a, f]) => `<div class="row" style="margin:6px 0;flex-wrap:nowrap;gap:6px"><b style="width:70px;flex:none">${{ fifo: "FIFO", lru: "LRU", opt: "Optimal" }[a]}</b>${f.map((v, k) => { const bad = k > 0 && v > f[k - 1]; return `<div style="flex:1;text-align:center"><div style="height:${8 + (v / max) * 50}px;background:${bad ? "var(--bad)" : "var(--c)"};border-radius:3px 3px 0 0;opacity:${a === algo ? 1 : 0.55}"></div><div class="small"><b>${v}</b><span class="mute"> @${k + 1}</span></div></div>`; }).join("")}</div>`).join("") +
          (rows[0][1].some((v, k) => k > 0 && v > rows[0][1][k - 1]) ? `<p class="badline">Belady's anomaly: FIFO faults went up when a frame was added (red bar).</p>` : `<p class="small mute">Each bar is the fault count with 1 to 6 frames (@n).</p>`);
      };
      g("#pr-a").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; algo = b.dataset.a; g("#pr-a").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); run(); });
      g("#pr-s").addEventListener("input", run); g("#pr-n").addEventListener("input", run);
      g("#pr-bel").addEventListener("click", () => { g("#pr-s").value = "1 2 3 4 1 2 5 1 2 3 4 5"; g("#pr-n").value = 3; algo = "fifo"; g("#pr-a").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.a === "fifo")); run(); });
      run();
    },
  },

  examples: [
    { title: "FIFO, LRU and Optimal on one string", q: "Reference string 2 3 2 1 5 2 4 5 3 2 5 2, three frames, all empty at the start. Count the faults for each policy.",
      steps: ["The first three distinct pages (2, 3, 1) fault in every policy: 3 faults; the second 2 is a hit.",
        "<b>FIFO</b>: 5 evicts 2 (oldest), 2 evicts 3, 4 evicts 1, 5 hits, 3 evicts 5, 2 hits, 5 evicts 2, 2 evicts 4. Total 9.",
        "<b>LRU</b>: 5 evicts 3 (2 was used more recently), 2 hits, 4 evicts 1, 5 hits, 3 evicts 2, 2 evicts 4, 5 and 2 hit. Total 7.",
        "<b>Optimal</b>: 5 evicts 1 (never used again), 2 hits, 4 evicts 2 (next used farthest), 5 and 3 hit, 2 evicts 3, 5 and 2 hit. Total 6."],
      ans: "FIFO 9, LRU 7, Optimal 6. It is the simulator's default string: click each policy and compare." },
    { title: "Belady's anomaly", q: "1 2 3 4 1 2 5 1 2 3 4 5 with FIFO: 3 frames vs 4 frames.",
      steps: ["With 3 frames: faults on 1 2 3 4 1 2 5, hits on 1 2, faults on 3 4, hit on 5: 9 faults.", "With 4 frames: faults on 1 2 3 4, hits on 1 2, faults on 5 1 2 3 4 5: 10 faults."], ans: "9 with 3 frames, 10 with 4. More memory, more faults." },
    { title: "Cost of page faults", q: "Memory access 200 ns. Servicing a fault takes 8 ms. One access in 1,000 faults. Effective access time?",
      steps: ["8 ms = 8,000,000 ns.", "EAT = 0.999 × 200 + 0.001 × 8,000,000 = 199.8 + 8,000."], ans: "≈ 8,200 ns, about 41 times slower than with no faults." },
    { title: "Fault rate for a target", q: "Same numbers. What fault rate keeps the slowdown under 10%?",
      steps: ["Need EAT &lt; 220 ns.", "200 + p × (8,000,000 − 200) &lt; 220 → p &lt; 20 / 7,999,800."], ans: "p &lt; 2.5 × 10<sup>−6</sup>: fewer than one fault in 400,000 accesses." },
  ],

  traps: [
    ["Hits do not reorder FIFO", "Only the load time matters. In LRU every hit moves the page to most recent."],
    ["Count the cold-start faults", "The first reference to each page always faults with empty frames. Some questions ask to exclude them: read carefully."],
    ["Belady is FIFO-only here", "LRU and Optimal are stack algorithms and never show it. Second chance can show it too."],
    ["Units in EAT", "Convert ms to ns before mixing. Add the dirty-page write-back time if the question says a fraction of victims are dirty."],
    ["Thrashing fix", "Adding processes makes it worse. Reduce the degree of multiprogramming or give more frames."],
    ["Optimal ties", "If several pages are never used again, any choice gives the same fault count for the rest of the string."],
  ],

  quiz: [
    { type: "mcq", q: "Which policy can suffer from Belady's anomaly?", opts: ["LRU", "Optimal", "FIFO", "None of them"], ans: 2, why: "FIFO is not a stack algorithm." },
    { type: "nat", q: "Reference string 1 2 3 1 4 2 5 1 2 3, three frames, LRU. How many faults?", ans: 8, why: "Only the second 1 and the last 2 hit: 10 − 2 = 8." },
    { type: "nat", q: "Same string and frames with Optimal. How many faults?", ans: 6, why: "1 2 3 fault; 1 hits; 4 evicts 3; 2 hits; 5 evicts 4; 1, 2 hit; 3 faults. 6." },
    { type: "nat", q: "Memory access 100 ns, fault service 10 ms, fault rate 0.0001. EAT in ns (nearest whole number)?", ans: 1100, tol: 0.5, why: "0.9999 × 100 + 0.0001 × 10,000,000 = 99.99 + 1,000 ≈ 1,100." },
    { type: "mcq", q: "Thrashing shows up as:", opts: ["High CPU use, low paging", "Low CPU use, high paging", "High CPU use, high paging", "Low CPU use, low paging"], ans: 1, why: "Processes spend their time waiting for page-ins, so the CPU idles." },
    { type: "msq", q: "Which are stack algorithms?", opts: ["FIFO", "LRU", "Optimal", "Second chance"], ans: [1, 2], why: "Their resident sets with n frames are subsets of those with n + 1 frames." },
  ],
});
