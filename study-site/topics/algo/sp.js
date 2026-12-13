TOPICS.push({
  id: "algo-sp", subject: "algo",
  name: "Shortest paths",
  short: "Shortest paths",
  color: "blue",
  what: "Finding cheapest paths in weighted graphs: relaxation, Dijkstra (and why negative edges break it), Bellman–Ford with negative-cycle detection, shortest paths in DAGs, Floyd–Warshall for all pairs, and how to choose.",

  idea: `<div class="two"><div class="idea">
    <p>A courier knows the travel time of every road and wants the fastest route from the depot to every address. Each address keeps a running estimate of its best time so far. Whenever a road u → v offers a better time to v (<b>reach u, then take the road</b>), the estimate for v is lowered. That single move is <b>relaxation</b>, and every shortest-path algorithm is just a smart order of relaxations.</p>
    <p><b>Dijkstra</b> always settles the closest unsettled address next, which is safe only if no road has negative time. <b>Bellman–Ford</b> simply relaxes every road V − 1 times, which handles negative roads and can detect a loop that keeps getting cheaper. <b>Floyd–Warshall</b> answers every pair at once.</p>
  </div><div>
    <div class="f">relax(u, v):
  if d[u] + w(u, v) &lt; d[v]:
      d[v] = d[u] + w(u, v); parent[v] = u</div>
    <div class="analogy">Unweighted graphs need none of this: BFS already gives fewest-edge paths.</div>
  </div></div>`,

  deep: [
    { name: "Problem variants and relaxation",
      what: "<b>Single-source</b>: shortest paths from s to every vertex. <b>Single-pair</b>: s to t (no algorithm is asymptotically faster than single-source in the worst case). <b>All-pairs</b>: every s to every t.",
      why: "Choosing the right variant and algorithm is most of the exam question.",
      how: "Initialise d[s] = 0, all others ∞; repeatedly relax edges. Shortest paths have <b>optimal substructure</b>: every prefix of a shortest path is a shortest path. The parent pointers form a <b>shortest-path tree</b>.",
      when: "Shortest paths are well defined only if no negative-weight cycle is reachable from s; otherwise distances can go to −∞." },
    { name: "Dijkstra's algorithm",
      what: "Greedy single-source algorithm for graphs with <b>non-negative</b> edge weights.",
      why: "It is the fastest general single-source method for non-negative weights.",
      how: `<ol><li>All vertices start unsettled with d = ∞, except d[s] = 0.</li><li>Pick the unsettled vertex u with the smallest d; settle it (its d is now final).</li><li>Relax every edge out of u.</li><li>Repeat until all reachable vertices are settled.</li></ol>`,
      when: "Correct because, with non-negative weights, no later path through an unsettled vertex can be shorter than the smallest current estimate. Cost: Θ(V²) with an array (dense graphs), Θ((V + E) log V) with a binary heap, Θ(E + V log V) with a Fibonacci heap.",
      f: "array Θ(V²)    binary heap Θ((V + E) log V)    Fibonacci heap Θ(E + V log V)" },
    { name: "Why negative edges break Dijkstra",
      what: "With a negative edge, a vertex settled early may later have a cheaper path through a vertex settled after it.",
      why: "Dijkstra's correctness argument assumes paths only get longer as they grow.",
      how: "A → B 2, A → C 3, C → B −2. Dijkstra settles B at 2 (closest), then C at 3; the edge C → B would give 1, but B is already final. True distance 1.",
      when: "Even one negative edge (with no negative cycle) can make Dijkstra wrong. Adding a constant to every edge to remove negatives does not fix it: it penalises paths with more edges and changes which path is shortest." },
    { name: "Bellman–Ford",
      what: "Single-source shortest paths for any weights, with detection of reachable negative cycles.",
      why: "Handles negative edges, and is a dynamic program: after pass k, d[v] is at most the weight of the shortest path using ≤ k edges.",
      how: "Repeat V − 1 times: relax every edge. Then make one more pass: if any edge can still be relaxed, a negative cycle is reachable from s.",
      when: "Θ(VE). A simple shortest path has at most V − 1 edges, which is why V − 1 passes suffice; it may finish early if a pass changes nothing.",
      f: "V − 1 passes over all E edges → Θ(VE); extra pass detects a negative cycle" },
    { name: "Shortest paths in a DAG",
      what: "Relax edges in topological order of their source vertices.",
      why: "In a DAG every path respects the topological order, so one pass suffices, even with negative edges.",
      how: "Topologically sort, then for each vertex in order relax its outgoing edges. Θ(V + E).",
      when: "Also gives <b>longest</b> paths in a DAG (negate weights, or use max). Longest simple paths in general graphs are NP-hard; DAGs are the exception (critical-path scheduling)." },
    { name: "Floyd–Warshall",
      what: "All-pairs shortest paths by dynamic programming over allowed intermediate vertices.",
      why: "Simple, handles negative edges, and suits dense graphs.",
      how: "D⁽ᵏ⁾[i][j] = min(D⁽ᵏ⁻¹⁾[i][j], D⁽ᵏ⁻¹⁾[i][k] + D⁽ᵏ⁻¹⁾[k][j]): the best path from i to j that may pass only through vertices 1 … k. Three nested loops with k outermost. Θ(V³) time, Θ(V²) space.",
      when: "A negative value on the diagonal (D[i][i] &lt; 0) at the end reveals a negative cycle. For sparse graphs with non-negative weights, V runs of Dijkstra are faster.",
      f: "D[i][j] = min(D[i][j], D[i][k] + D[k][j])   for k = 1 … V   → Θ(V³)" },
    { name: "How weight changes affect shortest paths",
      what: "Transforming every edge weight and asking whether shortest paths stay shortest.",
      why: "A favourite GATE question, usually paired with MSTs.",
      how: "Multiplying all weights by a positive constant scales every path equally: shortest paths are preserved. Adding α to every edge adds α × (number of edges) to each path: paths with fewer edges gain less, so shortest paths can change.",
      when: "Contrast: MSTs survive both changes (they depend only on the order of weights). Adding α changes shortest paths but not MSTs.",
      gate: ["2025-cs2-q37"] },
    { name: "Choosing an algorithm",
      what: "Matching the graph to the right method.",
      why: "The question usually tells you the conditions; the answer follows from them.",
      how: `<ul><li>Unweighted: BFS, Θ(V + E).</li><li>Non-negative weights, one source: Dijkstra.</li><li>Negative edges, one source, or need to detect negative cycles: Bellman–Ford.</li><li>DAG (any weights): topological-order relaxation, Θ(V + E).</li><li>All pairs, dense or with negative edges: Floyd–Warshall.</li></ul>`,
      when: "Watch for words like \"positive\", \"negative\", \"acyclic\", \"all pairs\" in the question." },
  ],

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="sp-e">Edges (u v weight)</label><input id="sp-e" value="s t 10, s y 5, t x 1, t y 2, y t 3, y x 9, y z 2, x z 4, z x 6, z s 7" style="flex:1 1 22em"></div>
      <div class="row" style="margin-top:8px"><label><input type="checkbox" id="sp-d" checked style="min-height:auto"> Directed</label><label for="sp-s">Source</label><select id="sp-s"></select>
        <span class="row" id="sp-m" role="group" aria-label="Algorithm"><button data-m="dij" class="on">Dijkstra</button><button data-m="bf">Bellman–Ford</button><button data-m="fw">Floyd–Warshall</button></span>
        <button id="sp-neg">Load negative-edge example</button></div>
      <svg id="sp-svg" width="100%" role="img" aria-label="Graph with the shortest-path tree highlighted"></svg>
      <div class="stats" id="sp-st"></div>
      <div class="scroll"><table id="sp-tab"></table></div>
      <p class="mute small">Sample graph. Dijkstra never updates a vertex once it is settled, exactly as the textbook algorithm; compare its answer with Bellman–Ford on the negative-edge example.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let m = "dij";
      const f = (x) => (x === Infinity ? "∞" : x);
      const run = () => {
        const G = ALGO.parseGraph(g("#sp-e").value, g("#sp-d").checked); if (!G.verts.length) return;
        const sel = g("#sp-s"), cur = sel.value;
        sel.innerHTML = G.verts.map((v) => `<option${v === cur ? " selected" : ""}>${v}</option>`).join("");
        const s = sel.value || G.verts[0], neg = G.edges.some((e) => e.w < 0);
        const tab = g("#sp-tab");
        if (m === "fw") {
          const r = ALGO.floyd(G), negc = r.M.some((row, i) => row[i] < 0);
          AUI.drawGraph(g("#sp-svg"), G, {});
          g("#sp-st").innerHTML = `<div><span>All pairs</span><b class="big">${G.verts.length}² entries</b></div><div><span>Negative cycle</span><b class="big ${negc ? "badline" : ""}">${negc ? "Yes" : "No"}</b></div>`;
          tab.innerHTML = `<tr><th>from \\ to</th>${r.V.map((v) => `<th>${v}</th>`).join("")}</tr>` + r.M.map((row, i) => `<tr><th>${r.V[i]}</th>${row.map((x) => `<td>${f(x)}</td>`).join("")}</tr>`).join("");
          return;
        }
        const r = m === "dij" ? ALGO.dijkstra(G, s) : ALGO.bellmanFord(G, s);
        const hi = new Set(Object.entries(r.P).map(([v, p]) => p + "|" + v));
        AUI.drawGraph(g("#sp-svg"), G, { hi, label: Object.fromEntries(G.verts.map((v) => [v, f(r.D[v])])) });
        g("#sp-st").innerHTML = (m === "dij" ? `<div><span>Settle order</span><b class="big mono">${r.rows.map((x) => x.pick).join(" ")}</b></div>` : `<div><span>Passes used</span><b class="big">${r.passes.length}</b><div class="small mute">at most V − 1 = ${G.verts.length - 1}</div></div><div><span>Negative cycle</span><b class="big ${r.neg ? "badline" : ""}">${r.neg ? "Yes" : "No"}</b></div>`) +
          (m === "dij" && neg ? `<p class="badline" style="flex-basis:100%">Negative edge present: Dijkstra's answer may be wrong. Compare with Bellman–Ford.</p>` : "");
        const rows = m === "dij" ? r.rows.map((x, i) => [`settle ${x.pick}`, x.D]) : r.passes.map((x, i) => [`after pass ${i + 1}`, x]);
        tab.innerHTML = `<tr><th>Step</th>${G.verts.map((v) => `<th>${v}</th>`).join("")}</tr>` + rows.map(([k, D]) => `<tr><td>${k}</td>${G.verts.map((v) => `<td>${f(D[v])}</td>`).join("")}</tr>`).join("");
      };
      g("#sp-m").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; m = b.dataset.m; g("#sp-m").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); run(); });
      g("#sp-neg").addEventListener("click", () => { g("#sp-e").value = "A B 2, A C 3, C B -2"; g("#sp-d").checked = true; g("#sp-s").innerHTML = ""; run(); });
      root.querySelectorAll("#sp-e,#sp-d,#sp-s").forEach((el) => el.addEventListener("input", run));
      const ro = new ResizeObserver(run); ro.observe(g("#sp-svg"));
      run();
    },
  },

  examples: [
    { title: "Dijkstra, iteration by iteration", q: "Directed edges s→t 10, s→y 5, t→x 1, t→y 2, y→t 3, y→x 9, y→z 2, x→z 4, z→x 6, z→s 7. Shortest distances from s?",
      steps: ["Settle s (0): t = 10, y = 5.", "Settle y (5): t = min(10, 8) = 8, x = 14, z = 7.", "Settle z (7): x = min(14, 13) = 13.", "Settle t (8): x = min(13, 9) = 9. Settle x (9)."], ans: "t 8, x 9, y 5, z 7; settle order s, y, z, t, x. This is the simulator's default." },
    { title: "A negative edge fools Dijkstra", q: "A→B 2, A→C 3, C→B −2. Dijkstra from A vs the true distances?",
      steps: ["Dijkstra settles B at 2 (smallest), then C at 3; it never updates the settled B.", "True shortest A→B is A→C→B = 3 − 2 = 1, which Bellman–Ford finds."], ans: "Dijkstra reports B = 2; the correct answer is 1. Press \"Load negative-edge example\" and switch algorithms." },
    { title: "Detecting a negative cycle", q: "A→B 1, B→C −2, C→A 0, C→D 3. What does Bellman–Ford report from A?",
      steps: ["The cycle A→B→C→A has weight 1 − 2 + 0 = −1.", "After V − 1 = 3 passes some edge on the cycle can still be relaxed; the extra pass detects it."], ans: "A reachable negative cycle: shortest distances are undefined (−∞) for A, B, C and D." },
  ],

  traps: [
    ["Dijkstra needs non-negative weights", "One negative edge can produce a wrong answer, even without negative cycles."],
    ["Adding a constant changes shortest paths", "Paths with more edges are penalised more; MSTs are unaffected."],
    ["Bellman–Ford pass count", "V − 1 passes, then one more to detect negative cycles."],
    ["k is the outer loop in Floyd–Warshall", "The loop over intermediate vertices must be outermost."],
    ["DAGs are the easy case", "Topological-order relaxation is Θ(V + E) and allows negative edges."],
    ["Heap vs array Dijkstra", "Θ(V²) can beat Θ(E log V) on dense graphs."],
  ],

  quiz: [
    { type: "mcq", q: "Dijkstra's algorithm with a binary heap runs in:", opts: ["Θ(V²)", "Θ((V + E) log V)", "Θ(VE)", "Θ(V³)"], ans: 1, why: "V extract-min and up to E decrease-key operations, each Θ(log V)." },
    { type: "mcq", q: "Single-source shortest paths in a graph with some negative edges but no negative cycles:", opts: ["Dijkstra", "Bellman–Ford", "BFS", "Prim"], ans: 1, why: "Bellman–Ford handles negative edges." },
    { type: "nat", q: "Directed edges s→t 10, s→y 5, t→x 1, t→y 2, y→t 3, y→x 9, y→z 2, x→z 4, z→x 6, z→s 7. Shortest distance from s to x?", ans: 9, why: "s→y→t→x = 5 + 3 + 1." },
    { type: "mcq", q: "Floyd–Warshall on V vertices runs in:", opts: ["Θ(V²)", "Θ(V² log V)", "Θ(V³)", "Θ(VE)"], ans: 2, why: "Three nested loops over vertices." },
    { type: "mcq", q: "Fastest way to find single-source shortest paths in a weighted DAG with negative edges:", opts: ["Dijkstra", "Bellman–Ford", "Relax edges in topological order", "Floyd–Warshall"], ans: 2, why: "Θ(V + E) and correct with negative weights." },
    { type: "nat", q: "How many relaxation passes over all edges does Bellman–Ford need (before the negative-cycle check) for a graph with 6 vertices?", ans: 5, why: "V − 1." },
  ],
});
