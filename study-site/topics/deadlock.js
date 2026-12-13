TOPICS.push({
  id: "deadlock",
  name: "Deadlock",
  short: "Deadlock",
  color: "green",
  what: "The four conditions, resource-allocation graphs, the Banker's algorithm and the one-line formula for the minimum resources that rule deadlock out.",

  idea: `<div class="two"><div class="idea">
    <p>Four cars reach a four-way crossing at once. Each has moved into the junction (<b>holds</b> one quarter of it) and needs the quarter in front, which the next car holds (<b>waits</b>). Nobody reverses (<b>no preemption</b>), each quarter fits one car (<b>mutual exclusion</b>), and the waits form a ring (<b>circular wait</b>). All four conditions together: <b>deadlock</b>.</p>
    <p>Break any one condition and deadlock is impossible. That is <b>prevention</b>. Or let requests happen but refuse any that could lead to a stuck ring: that is <b>avoidance</b> (Banker's algorithm). Or let it happen, find it and recover: <b>detection</b>.</p>
  </div><div>
    <svg viewBox="0 0 320 220" width="100%" role="img" aria-label="Resource allocation graph with a cycle: P1 holds R1 and requests R2, P2 holds R2 and requests R1">
      <defs><marker id="ar2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
      <g stroke="currentColor" stroke-width="2" fill="none" marker-end="url(#ar2)">
        <path d="M95 60H218"/><path d="M250 82V138"/><path d="M220 160H100"/><path d="M70 138V82"/>
      </g>
      <g stroke="var(--c)" stroke-width="3" fill="var(--bg)"><circle cx="70" cy="60" r="24"/><circle cx="250" cy="160" r="24"/><rect x="220" y="36" width="60" height="46" rx="4"/><rect x="40" y="138" width="60" height="46" rx="4"/></g>
      <g fill="currentColor"><circle cx="250" cy="59" r="5"/><circle cx="70" cy="161" r="5"/></g>
      <g text-anchor="middle" font-weight="700"><text x="70" y="65">P1</text><text x="250" y="165">P2</text><text x="250" y="30">R2</text><text x="70" y="206">R1</text></g>
      <g font-size="12"><text x="120" y="52">requests</text><text x="258" y="114">held by</text><text x="128" y="152">requests</text><text x="78" y="114">held by</text></g>
    </svg>
    <div class="analogy">Arrow from process to resource = request. Arrow from resource (a dot inside the box is one instance) to process = assignment.</div>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="bk-n">Processes</label><input id="bk-n" type="number" min="1" max="8" value="5"><label for="bk-m">Resource types</label><input id="bk-m" type="number" min="1" max="5" value="3"></div>
      <div class="scroll" style="margin-top:12px"><table class="matrix"><thead id="bk-h"></thead><tbody id="bk-b"></tbody></table></div>
      <div class="row" style="margin-top:10px"><b>Available</b><span id="bk-av" class="row"></span></div>
      <div id="bk-out" style="margin-top:14px"></div>
      <h3>Try a request</h3>
      <div class="row"><label for="bk-p">Process</label><select id="bk-p"></select><span id="bk-rq" class="row"></span><button class="pri" id="bk-go">Request</button></div>
      <div id="bk-rout" style="margin-top:10px"></div>
      <p class="mute small">The safety scan restarts from P0 after each pass and picks the lowest-numbered process that fits. Other safe orders may exist.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let A = [[1, 1, 2], [2, 1, 2], [4, 0, 1], [0, 2, 0], [1, 1, 2]], M = [[4, 3, 3], [3, 2, 2], [9, 0, 2], [7, 5, 3], [1, 1, 2]], AV = [2, 1, 0];
      const inp = (v, d, lbl) => `<input type="number" min="0" value="${v}" ${d} aria-label="${lbl}">`;
      const R = (j) => "R" + (j + 1);
      const resize = () => {
        const n = Math.min(8, Math.max(1, +g("#bk-n").value || 1)), m = Math.min(5, Math.max(1, +g("#bk-m").value || 1));
        const fit = (row) => Array.from({ length: m }, (_, j) => row[j] || 0);
        A = Array.from({ length: n }, (_, i) => fit(A[i] || [])); M = Array.from({ length: n }, (_, i) => fit(M[i] || [])); AV = fit(AV);
        build();
      };
      const build = () => {
        const m = AV.length;
        const cols = (lbl) => Array.from({ length: m }, (_, j) => `<th>${lbl} ${R(j)}</th>`).join("");
        g("#bk-h").innerHTML = `<tr><th></th>${cols("Alloc")}${cols("Max")}${cols("Need")}</tr>`;
        g("#bk-av").innerHTML = AV.map((v, j) => `<label class="small">${R(j)} ${inp(v, `data-av="${j}"`, "Available " + R(j))}</label>`).join("");
        g("#bk-p").innerHTML = A.map((_, i) => `<option value="${i}">P${i}</option>`).join("");
        g("#bk-rq").innerHTML = AV.map((_, j) => `<label class="small">${R(j)} ${inp(j === 0 ? 2 : j === 1 ? 1 : 0, `data-rq="${j}"`, "Request " + R(j))}</label>`).join("");
        g("#bk-p").value = Math.min(3, A.length - 1);
        rows();
      };
      const rows = () => {
        const s = OS.safety(A, M, AV);
        g("#bk-b").innerHTML = A.map((r, i) => `<tr><th>P${i}</th>${r.map((v, j) => `<td>${inp(v, `data-a="${i},${j}"`, `P${i} allocation ${R(j)}`)}</td>`).join("")}${M[i].map((v, j) => `<td>${inp(v, `data-m="${i},${j}"`, `P${i} max ${R(j)}`)}</td>`).join("")}${s.need[i].map((v) => `<td><b style="color:${v < 0 ? "var(--bad)" : "inherit"}">${v}</b></td>`).join("")}</tr>`).join("");
        if (s.error) { g("#bk-out").innerHTML = `<p class="badline">${s.error}</p>`; return; }
        g("#bk-out").innerHTML = `<p class="${s.safe ? "okline" : "badline"} big">${s.safe ? "Safe: " + s.seq.map((i) => "P" + i).join(" → ") : "Unsafe"}</p>
          <ol class="steps">${s.steps.map((st) => `<li>Need of P${st.i} = (${s.need[st.i].join(", ")}) ≤ Work (${st.before.join(", ")}). P${st.i} finishes and returns (${A[st.i].join(", ")}): Work = (${st.after.join(", ")}).</li>`).join("")}
          ${s.safe ? "" : `<li><b>Stuck:</b> ${s.stuck.map((i) => `P${i} needs (${s.need[i].join(", ")})`).join("; ")}, more than Work.</li>`}</ol>`;
        g("#bk-rout").innerHTML = "";
      };
      root.addEventListener("change", (e) => {
        const t = e.target, v = Math.max(0, Math.round(+t.value) || 0);
        if (t.dataset.a) { const [i, j] = t.dataset.a.split(","); A[i][j] = v; rows(); }
        else if (t.dataset.m) { const [i, j] = t.dataset.m.split(","); M[i][j] = v; rows(); }
        else if (t.dataset.av) { AV[+t.dataset.av] = v; rows(); }
        else if (t.id === "bk-n" || t.id === "bk-m") resize();
      });
      g("#bk-go").addEventListener("click", () => {
        const i = +g("#bk-p").value, req = [...root.querySelectorAll("[data-rq]")].map((x) => Math.max(0, +x.value || 0));
        const r = OS.request(A, M, AV, i, req);
        let html = `<p class="${r.granted ? "okline" : "badline"}">${r.granted ? "Grant." : "Do not grant."} ${r.why}</p>`;
        if (r.after) html += `<p class="small">After the pretend grant, Available = (${r.avail.join(", ")}). ${r.after.safe ? "Safe order: " + r.after.seq.map((k) => "P" + k).join(" → ") : "Finishes " + (r.after.seq.map((k) => "P" + k).join(", ") || "nobody") + ", then " + r.after.stuck.map((k) => "P" + k).join(", ") + " can never get their Need."}</p>`;
        g("#bk-rout").innerHTML = html;
      });
      build();
    },
  },

  examples: [
    { title: "Is the state safe?", q: "Resources R1 R2 R3. Allocation: P0 (1,1,2), P1 (2,1,2), P2 (4,0,1), P3 (0,2,0), P4 (1,1,2). Max: P0 (4,3,3), P1 (3,2,2), P2 (9,0,2), P3 (7,5,3), P4 (1,1,2). Available (2,1,0).",
      steps: ["Need = Max − Allocation: P0 (3,2,1), P1 (1,1,0), P2 (5,0,1), P3 (7,3,3), P4 (0,0,0).", "Work (2,1,0). P1 fits: Work becomes (4,2,2). P4 fits: (5,3,4).", "Second pass: P0 (3,2,1) fits: (6,4,6). P2 (5,0,1) fits: (10,4,7). P3 (7,3,3) fits: (10,6,7)."], ans: "Safe, e.g. P1 → P4 → P0 → P2 → P3. This is the simulator's default." },
    { title: "A request that fits but must still wait", q: "Same state. P3 requests (2,1,0). Grant it?",
      steps: ["Request ≤ Need of P3 (7,3,3): yes. Request ≤ Available (2,1,0): yes.", "Pretend: Available becomes (0,0,0), P3's allocation (2,3,0).", "Only P4 (need 0) fits: Work (1,1,2). Then P1: (3,2,4). Then P0: (4,3,6).", "P2 needs 5 of R1 but Work has 4; P3 needs (5,2,3). Stuck."], ans: "No. The resulting state is unsafe, so P3 waits even though the resources are free." },
    { title: "Minimum units to rule deadlock out", q: "Three processes need at most 2, 3 and 4 units of a resource. What is the fewest units that guarantees no deadlock?",
      steps: ["Worst case: each holds one less than its maximum: 1 + 2 + 3 = 6 units, all stuck.", "One extra unit lets someone finish and release everything."], ans: "7" },
    { title: "Cycle but no deadlock", q: "R1 has two instances. P1 holds one and requests R2. P2 holds R2 and requests R1. P3 holds the other R1 instance and requests nothing. Deadlock?",
      steps: ["P1 → R2 → P2 → R1 → P1 is a cycle.", "But P3 is not waiting. It finishes and frees its R1 instance, which P2 takes. P2 finishes and frees R2 for P1."], ans: "No deadlock. A cycle is sufficient only when every resource has one instance." },
  ],

  traps: [
    ["Unsafe is not deadlock", "An unsafe state may still end well if processes do not ask for their full maximum."],
    ["Request > Need is an error", "It is not a wait. The process broke its declared maximum."],
    ["Fits ≠ granted", "In Banker's, a request that is available can still be refused if the pretend state is unsafe."],
    ["Off by one in the formula", "Deadlock possible when R ≤ Σ(kᵢ − 1). Free when R ≥ Σ(kᵢ − 1) + 1. Watch whether the question asks for the maximum that can still deadlock or the minimum that cannot."],
    ["Cycle with multiple instances", "Only a possibility of deadlock. Check whether some process on or off the cycle can finish."],
    ["Prevention vs avoidance", "Prevention changes how processes may request (always). Avoidance checks each request at run time and needs maximum claims in advance."],
  ],

  quiz: [
    { type: "msq", q: "Which are necessary conditions for deadlock?", opts: ["Mutual exclusion", "Hold and wait", "Preemption", "Circular wait"], ans: [0, 1, 3], why: "The third condition is <em>no</em> preemption." },
    { type: "nat", q: "Five processes each need at most 3 units of a resource. Minimum units that guarantee no deadlock?", ans: 11, why: "5 × (3 − 1) + 1 = 11." },
    { type: "mcq", q: "A resource-allocation graph with multi-instance resources has a cycle. Then:", opts: ["Deadlock exists", "No deadlock exists", "Deadlock may or may not exist", "The system is in a safe state"], ans: 2, why: "A cycle is necessary but, with several instances, not sufficient." },
    { type: "mcq", q: "Requiring each process to request all its resources before it starts breaks:", opts: ["Mutual exclusion", "Hold and wait", "No preemption", "Circular wait"], ans: 1, why: "A process then never holds some resources while waiting for others." },
    { type: "nat", q: "A system has 6 identical tape drives. Each process needs at most 2. What is the largest number of processes for which deadlock is impossible?", ans: 5, why: "n(2 − 1) + 1 ≤ 6 gives n ≤ 5." },
    { type: "mcq", q: "Numbering resource types and requesting only in increasing order prevents deadlock by breaking:", opts: ["Hold and wait", "No preemption", "Circular wait", "Mutual exclusion"], ans: 2, why: "A cycle would need someone to request a lower number than one it holds." },
  ],
});
