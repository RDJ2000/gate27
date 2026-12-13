TOPICS.push({
  id: "disk",
  name: "I/O and disk scheduling",
  short: "Disk",
  color: "green",
  what: "Order the pending disk requests to cut head movement: FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK, plus the access-time formula.",

  idea: `<div class="two"><div class="idea">
    <p>The disk head is a lift in a 200-floor building, and the request queue is the list of floors people are waiting on. Moving between floors (<b>seek</b>) is the slow part.</p>
    <p><b>FCFS</b> visits floors in the order called: fair, lots of travel. <b>SSTF</b> always goes to the nearest waiting floor: little travel, but people at the far ends can wait forever. <b>SCAN</b> is a real lift: go all the way up serving floors, then all the way down. <b>LOOK</b> turns around at the last request instead of the roof. <b>C-SCAN</b> and <b>C-LOOK</b> serve only on the way up, then return to the bottom without stopping, so waits are more even.</p>
  </div><div>
    <div class="f">access time = seek + rotational latency + transfer
average latency = ½ × (60 / RPM) s
transfer = bytes / transfer rate</div>
    <div class="analogy">The 2027 syllabus keeps disk scheduling under OS (I/O scheduling); magnetic-disk geometry was dropped from Computer Organization, so expect head-movement questions rather than heavy geometry.</div>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <div class="row" id="dk-a" role="group" aria-label="Algorithm"><button data-a="fcfs">FCFS</button><button data-a="sstf">SSTF</button><button data-a="scan" class="on">SCAN</button><button data-a="look">LOOK</button><button data-a="cscan">C-SCAN</button><button data-a="clook">C-LOOK</button></div>
      <div class="row" style="margin-top:10px"><label for="dk-q">Requests</label><input id="dk-q" value="82 170 43 140 24 16 190" style="flex:1 1 16em">
        <label for="dk-h">Head</label><input id="dk-h" type="number" min="0" value="50"><label for="dk-m">Last cylinder</label><input id="dk-m" type="number" min="1" value="199">
        <label for="dk-d">Direction</label><select id="dk-d"><option value="up">Towards larger</option><option value="down">Towards 0</option></select></div>
      <div class="stats" id="dk-st"></div>
      <div class="scroll"><svg id="dk-svg" width="100%" height="320" role="img" aria-label="Head position over time"></svg></div>
      <p id="dk-path" class="mono small"></p>
      <h3>All six on this queue</h3>
      <div id="dk-cmp"></div>
      <p class="mute small">SSTF ties go to the request in the current direction. Dashed segment = C-SCAN or C-LOOK return jump.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let algo = "scan";
      const svg = g("#dk-svg");
      const names = { fcfs: "FCFS", sstf: "SSTF", scan: "SCAN", look: "LOOK", cscan: "C-SCAN", clook: "C-LOOK" };
      const inputs = () => {
        const max = Math.max(1, +g("#dk-m").value || 199);
        const q = g("#dk-q").value.split(/[\s,]+/).map(Number).filter((x) => Number.isFinite(x) && x >= 0 && x <= max).slice(0, 20);
        return { q, head: Math.min(max, Math.max(0, +g("#dk-h").value || 0)), max, dir: g("#dk-d").value };
      };
      const draw = () => {
        const { q, head, max, dir } = inputs();
        if (!q.length) return;
        const r = OS.disk(q, head, algo, dir, max);
        g("#dk-st").innerHTML = `<div><span>Total head movement</span><b class="big">${r.total}</b></div>${r.jump ? `<div><span>Without the return jump</span><b class="big">${r.total - r.jump}</b></div>` : ""}<div><span>Average per request</span><b class="big">${+(r.total / q.length).toFixed(2)}</b></div>`;
        g("#dk-path").textContent = r.path.join(" → ");
        const W = svg.clientWidth || 600, H = 320, L = 16, Rt = 16, T = 26, B = 14;
        const x = (c) => L + (c / max) * (W - L - Rt), y = (i) => T + (i / Math.max(1, r.path.length - 1)) * (H - T - B);
        let s = `<line x1="${x(0)}" y1="${T - 12}" x2="${x(max)}" y2="${T - 12}" stroke="var(--rule)" stroke-width="2"/><text x="${x(0)}" y="12">0</text><text x="${x(max)}" y="12" text-anchor="end">${max}</text>`;
        r.path.forEach((c, i) => {
          if (i) {
            const jmp = (algo === "cscan" || algo === "clook") && Math.abs(c - r.path[i - 1]) === r.jump && r.jump && ((dir === "up") === (c < r.path[i - 1]));
            s += `<line x1="${x(r.path[i - 1])}" y1="${y(i - 1)}" x2="${x(c)}" y2="${y(i)}" stroke="var(--c)" stroke-width="3" ${jmp ? 'stroke-dasharray="6 6" opacity=".6"' : ""}/>`;
          }
        });
        r.path.forEach((c, i) => {
          const isReq = i > 0 && q.includes(c);
          s += `<circle cx="${x(c)}" cy="${y(i)}" r="${i ? 6 : 8}" fill="${i === 0 ? "var(--ink)" : isReq ? "var(--c)" : "var(--bg)"}" stroke="var(--c)" stroke-width="2"/><text x="${x(c) + (x(c) > W - 60 ? -10 : 10)}" y="${y(i) + 4}" text-anchor="${x(c) > W - 60 ? "end" : "start"}">${c}</text>`;
        });
        svg.innerHTML = s;
        const all = Object.keys(names).map((a) => [a, OS.disk(q, head, a, dir, max).total]);
        const top = Math.max(...all.map((a) => a[1]));
        g("#dk-cmp").innerHTML = all.map(([a, v]) => `<div class="row" style="flex-wrap:nowrap;margin:4px 0"><b style="width:70px;flex:none">${names[a]}</b><div style="flex:1"><div style="height:22px;border-radius:4px;background:var(--c);opacity:${a === algo ? 1 : 0.5};width:${(v / top) * 100}%"></div></div><b style="width:4em;text-align:right;flex:none">${v}</b></div>`).join("");
      };
      g("#dk-a").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; algo = b.dataset.a; g("#dk-a").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); draw(); });
      root.querySelectorAll("#dk-q,#dk-h,#dk-m,#dk-d").forEach((el) => el.addEventListener("input", draw));
      const ro = new ResizeObserver(draw); ro.observe(svg);
      draw();
    },
  },

  examples: [
    { title: "Six algorithms on one queue", q: "Cylinders 0–199, head at 50 moving towards larger numbers. Queue: 82, 170, 43, 140, 24, 16, 190. Total head movement for each algorithm?",
      steps: ["<b>FCFS</b>: 32 + 88 + 127 + 97 + 116 + 8 + 174 = 642.", "<b>SSTF</b>: 43 is nearest (7), then 24, 16, then back up 82, 140, 170, 190: 7 + 19 + 8 + 66 + 58 + 30 + 20 = 208.", "<b>SCAN</b>: up to 199 (149), then down to 16 (183): 332.", "<b>LOOK</b>: up to 190 (140), then down to 16 (174): 314.", "<b>C-SCAN</b>: up to 199 (149), jump to 0 (199), up to 43 (43): 391; 192 without the jump.", "<b>C-LOOK</b>: up to 190 (140), jump to 16 (174), up to 43 (27): 341; 167 without the jump."],
      ans: "FCFS 642, SSTF 208, SCAN 332, LOOK 314, C-SCAN 391, C-LOOK 341. This is the simulator's default." },
    { title: "Average rotational latency", q: "A disk spins at 7,200 RPM. Average rotational latency?",
      steps: ["One rotation: 60 / 7,200 s = 8.33 ms.", "On average the sector is half a turn away."], ans: "4.17 ms" },
    { title: "Time to read one sector", q: "Average seek 5 ms, 6,000 RPM, 100 sectors per track, 512 B sectors. Average time to read one sector?",
      steps: ["Rotation: 60 / 6,000 s = 10 ms; average latency 5 ms.", "Transfer one sector: 10 ms / 100 = 0.1 ms.", "5 + 5 + 0.1."], ans: "10.1 ms" },
  ],

  traps: [
    ["SCAN goes to the edge", "SCAN travels to cylinder 0 or the last cylinder even with no request there. LOOK does not."],
    ["The C-SCAN jump", "Check whether the question counts the return seek. Calculate both if unsure, then match the options."],
    ["Starting direction", "SCAN and LOOK answers depend on the initial direction. It is usually given as \"moving towards larger cylinder numbers\" or via the previous request."],
    ["SSTF is not optimal", "Greedy nearest-first can lose to a schedule that sweeps once."],
    ["Average latency is half", "Use half a rotation for average latency, a full rotation for the worst case."],
    ["Last cylinder", "Cylinders 0–199 means the last is 199, not 200."],
  ],

  quiz: [
    { type: "nat", q: "Cylinders 0–99, head at 40 moving up. Queue: 45, 20, 90, 10, 50, 60, 80, 25, 70. Total head movement with LOOK?", ans: 130, why: "Up to 90 (50), down to 10 (80): 130." },
    { type: "nat", q: "Same queue with C-LOOK, counting the return jump?", ans: 145, why: "Up to 90 (50), jump to 10 (80), up to 25 (15): 145." },
    { type: "nat", q: "Same queue with SCAN?", ans: 148, why: "Up to 99 (59), down to 10 (89): 148." },
    { type: "mcq", q: "Which algorithm can starve requests at the edges of the disk?", opts: ["FCFS", "SSTF", "SCAN", "C-LOOK"], ans: 1, why: "New nearby requests keep winning." },
    { type: "nat", q: "Average rotational latency in ms of a 12,000 RPM disk?", ans: 2.5, tol: 0.01, why: "One rotation 5 ms; half is 2.5 ms." },
    { type: "mcq", q: "C-SCAN gives more uniform waiting times than SCAN because:", opts: ["It moves faster", "It serves requests in one direction only, treating the disk as circular", "It skips the edges", "It picks the nearest request"], ans: 1, why: "After a sweep, the requests at the start of the next sweep have waited longest, so serving them next evens out waits." },
  ],
});
