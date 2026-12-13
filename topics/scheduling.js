TOPICS.push({
  id: "scheduling",
  name: "CPU scheduling",
  short: "Scheduling",
  color: "blue",
  what: "Who gets the CPU next: FCFS, SJF, SRTF, Round Robin and priority, and how to get CT, TAT, WT and RT right every time.",

  idea: `<div class="two"><div class="idea">
    <p>Picture one billing counter and a line of customers with different cart sizes. The cashier is the <b>CPU</b>, each cart's item count is the <b>burst time</b>.</p>
    <p><b>FCFS</b> serves in arrival order: fair, but one huge cart at the front makes everyone wait (the <b>convoy effect</b>). <b>SJF</b> lets the smallest cart go first: the average wait drops as low as it can go, but a big cart can wait forever (<b>starvation</b>). <b>SRTF</b> is SJF that may interrupt the current customer when a smaller cart arrives. <b>Round Robin</b> serves everyone a few items at a time (the <b>quantum</b>), then sends them to the back of the line.</p>
  </div><div>
    <div class="analogy"><b>The four numbers, in one breath.</b> Completion time is when you leave. Turnaround is how long you were in the shop (leave − arrive). Waiting is turnaround minus the time you were actually being served. Response is how long until the cashier first touched your cart.</div>
    <div class="f">TAT = CT − AT
WT  = TAT − BT
RT  = (first time on CPU) − AT</div>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <div class="row" id="sc-algos" role="group" aria-label="Algorithm">
        <button data-a="fcfs">FCFS</button><button data-a="sjf">SJF</button><button data-a="srtf">SRTF</button><button data-a="rr" class="on">Round Robin</button><button data-a="prio">Priority</button><button data-a="pprio">Priority (preemptive)</button>
      </div>
      <div class="row" style="margin-top:10px"><label for="sc-q">Quantum</label><input id="sc-q" type="number" min="1" value="2">
        <label><input type="checkbox" id="sc-low" checked style="min-height:auto"> Smaller priority number = higher priority</label></div>
      <div class="gantt" id="sc-g"></div><div class="ticks" id="sc-t"></div>
      <div class="stats" id="sc-s"></div>
      <div class="scroll"><table><thead><tr><th>Process</th><th>Arrival</th><th>Burst</th><th>Priority</th><th>CT</th><th>TAT</th><th>WT</th><th>RT</th><th></th></tr></thead><tbody id="sc-rows"></tbody></table></div>
      <div class="row" style="margin-top:12px"><button id="sc-add">Add process</button><button id="sc-ex">Load example</button></div>
      <p class="mute small">Ties go to the earlier arrival, then the lower-numbered process. A running process is not preempted by an equal one. In Round Robin, a process arriving exactly when a quantum ends joins the queue before the preempted process.</p>
    </div>`,
    init(root) {
      const HUES = ["#0a5cff", "#e6261f", "#00a05a", "#b07800", "#7a3fd0", "#0096a8", "#d6336c", "#5c6b00"];
      let algo = "rr";
      let P = [[0, 5, 3], [1, 3, 1], [2, 1, 4], [3, 2, 2], [4, 3, 5]];
      const g = (s) => root.querySelector(s);
      const run = () => {
        const procs = P.map((p, i) => ({ id: "P" + (i + 1), at: p[0], bt: Math.max(1, p[1]), pr: p[2] }));
        const r = OS.schedule(procs, algo, { q: +g("#sc-q").value || 1, lowIsHigh: g("#sc-low").checked });
        const color = (id) => HUES[(+id.slice(1) - 1) % HUES.length];
        g("#sc-g").innerHTML = r.segs.map((s) => `<div class="${s.id ? "" : "idle"}" style="flex:${s.e - s.s};${s.id ? "background:" + color(s.id) : ""}">${s.id || "idle"}</div>`).join("");
        const ticks = [...new Set(r.segs.flatMap((s) => [s.s, s.e]))];
        g("#sc-t").innerHTML = ticks.map((x) => `<span style="left:${(x / r.end) * 100}%">${x}</span>`).join("");
        const f = (x) => +x.toFixed(2);
        const switches = r.segs.filter((s) => s.id).length - 1;
        g("#sc-s").innerHTML = `<div><span>Average TAT</span><b class="big">${f(r.avg.tat)}</b></div><div><span>Average WT</span><b class="big">${f(r.avg.wt)}</b></div><div><span>Average RT</span><b class="big">${f(r.avg.rt)}</b></div><div><span>CPU utilisation</span><b class="big">${f(r.util * 100)}%</b></div><div><span>Context switches</span><b class="big">${Math.max(0, switches)}</b></div>`;
        g("#sc-rows").innerHTML = r.rows.map((x, i) => `<tr><td><b style="color:${color(x.id)}">${x.id}</b></td>
          <td><input type="number" min="0" value="${P[i][0]}" data-i="${i}" data-k="0" aria-label="${x.id} arrival"></td>
          <td><input type="number" min="1" value="${P[i][1]}" data-i="${i}" data-k="1" aria-label="${x.id} burst"></td>
          <td><input type="number" value="${P[i][2]}" data-i="${i}" data-k="2" aria-label="${x.id} priority"></td>
          <td>${x.ct}</td><td>${x.tat}</td><td>${x.wt}</td><td>${x.rt}</td>
          <td><button data-del="${i}" aria-label="Remove ${x.id}" style="min-height:36px;padding:0 10px">×</button></td></tr>`).join("");
      };
      g("#sc-algos").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; algo = b.dataset.a; g("#sc-algos").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); run(); });
      g("#sc-rows").addEventListener("change", (e) => { const t = e.target; if (t.dataset.i === undefined) return; P[+t.dataset.i][+t.dataset.k] = Math.max(t.dataset.k === "2" ? -99 : +(t.dataset.k === "1"), Math.round(+t.value) || 0); run(); });
      g("#sc-rows").addEventListener("click", (e) => { const b = e.target.closest("[data-del]"); if (b && P.length > 1) { P.splice(+b.dataset.del, 1); run(); } });
      g("#sc-add").addEventListener("click", () => { if (P.length < 8) { P.push([P[P.length - 1][0] + 1, 3, 3]); run(); } });
      g("#sc-ex").addEventListener("click", () => { P = [[0, 7, 3], [2, 4, 1], [4, 1, 4], [5, 4, 2]]; run(); });
      g("#sc-q").addEventListener("input", run); g("#sc-low").addEventListener("change", run);
      run();
    },
  },

  examples: [
    { title: "SRTF with three preemption checks", q: "Processes (arrival, burst): P1 (0, 7), P2 (2, 4), P3 (4, 1), P4 (5, 4). Using SRTF, find the average waiting time.",
      steps: ["t = 0: only P1. Run P1.", "t = 2: P2 arrives with 4; P1 has 5 left. 4 &lt; 5, so P2 preempts.", "t = 4: P3 arrives with 1; P2 has 2 left. P3 runs 4 to 5.", "t = 5: remaining P1 5, P2 2, P4 4. P2 runs 5 to 7. Then P4 (4) beats P1 (5): 7 to 11. Then P1: 11 to 16.", "CT: P1 16, P2 7, P3 5, P4 11. TAT = CT − AT: 16, 5, 1, 6. WT = TAT − BT: 9, 1, 0, 2.", "Average WT = 12 / 4."],
      ans: "3 (average TAT is 7). Load this example in the simulator above and pick SRTF to see the chart." },
    { title: "Round Robin when an arrival and a preemption happen together", q: "q = 2. P1 (0, 5), P2 (1, 3), P3 (2, 1), P4 (3, 2), P5 (4, 3). Find the average turnaround time.",
      steps: ["0–2 P1. At t = 2, P2 (arrived at 1) and P3 (arrived at 2) are queued <em>before</em> P1 goes back. Queue: P2 P3 P1.", "2–4 P2. P4 and P5 arrive by 4 and join first: P3 P1 P4 P5 P2.", "4–5 P3 (done). 5–7 P1. 7–9 P4 (done). 9–11 P5. 11–12 P2 (done). 12–13 P1 (done). 13–14 P5 (done).", "CT: 13, 12, 5, 9, 14. TAT: 13, 11, 3, 6, 10. Sum 43."],
      ans: "43 / 5 = 8.6. This is the simulator's default; switch the algorithm to compare." },
    { title: "Exponential averaging", q: "α = 0.5, first prediction τ1 = 10. The actual bursts are 6, 4, 6. Find τ4.",
      steps: ["τ2 = 0.5·6 + 0.5·10 = 8", "τ3 = 0.5·4 + 0.5·8 = 6", "τ4 = 0.5·6 + 0.5·6 = 6"], ans: "6" },
    { title: "Context-switch overhead", q: "All processes are CPU-bound, the quantum is 8 ms and each switch costs 2 ms. What fraction of time does useful work?",
      steps: ["Each cycle is 8 ms of work plus 2 ms of switching.", "8 / (8 + 2) = 0.8."], ans: "80%" },
  ],

  traps: [
    ["Simultaneous arrival in RR", "If a new process arrives at the exact instant a quantum ends, GATE's usual convention puts the new arrival in the queue first. Check if the question states otherwise."],
    ["Response ≠ waiting", "For preemptive algorithms a process may wait several times; WT adds all of them, RT counts only until the first run."],
    ["Idle time", "If nothing has arrived, the CPU idles. CT still counts from 0, and utilisation drops."],
    ["Non-preemptive SJF does not interrupt", "A shorter job arriving mid-run waits. Only SRTF compares at every arrival."],
    ["Priority direction", "Some questions say a higher number is higher priority. Re-read before you start the chart."],
    ["Counting context switches", "Usually the switch at t = 0 (loading the first process) and at the very end are not counted. Read whether they are."],
  ],

  quiz: [
    { type: "mcq", q: "All processes arrive at time 0. Which policy gives the minimum average waiting time?", opts: ["FCFS", "SJF", "Round Robin", "Priority"], ans: 1, why: "Running shorter jobs first moves the waiting of many jobs earlier; SJF is provably optimal here." },
    { type: "nat", q: "FCFS with P1 (0, 6), P2 (1, 2), P3 (2, 8). Average waiting time? (2 decimals)", ans: 3.67, tol: 0.01, why: "Chart: P1 0–6, P2 6–8, P3 8–16. WT = 0, 5, 6, average 11/3 ≈ 3.67." },
    { type: "mcq", q: "Round Robin with a quantum larger than every burst behaves like:", opts: ["SJF", "FCFS", "SRTF", "Priority"], ans: 1, why: "Nobody is ever preempted, so the FIFO queue is served in arrival order." },
    { type: "msq", q: "Which policies can starve a process?", opts: ["FCFS", "SJF", "SRTF", "Round Robin", "Priority without aging"], ans: [1, 2, 4], why: "A steady stream of short or high-priority jobs can postpone a long or low-priority job forever. FCFS and RR always make progress." },
    { type: "nat", q: "SRTF with P1 (0, 10), P2 (1, 3), P3 (2, 1). Average waiting time? (2 decimals)", ans: 1.67, tol: 0.01, why: "P1 0–1, P2 1–2, P3 2–3, P2 3–5, P1 5–14. WT: P1 4, P2 1, P3 0 → 5/3 ≈ 1.67." },
    { type: "nat", q: "CPU-bound processes, quantum 10 ms, context switch 2.5 ms. CPU efficiency in percent?", ans: 80, tol: 0.01, why: "10 / (10 + 2.5) = 0.8." },
  ],
});
