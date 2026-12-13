TOPICS.push({
  id: "algo-mst", subject: "algo",
  name: "Minimum spanning trees",
  short: "MST",
  color: "red",
  what: "The cheapest set of edges that connects every vertex: the cut and cycle properties that make greedy work, Kruskal's and Prim's algorithms, uniqueness, and how MSTs respond to changes in edge weights.",

  idea: `<div class="two"><div class="idea">
    <p>You must connect towns with cables so that every town can reach every other, and each possible cable has a price. You never want a loop (one cable in it is redundant), so the answer is a <b>tree</b> touching every town: a <b>spanning tree</b>. The cheapest one is the <b>minimum spanning tree</b> (MST).</p>
    <p>Remarkably, simple greed works. Draw any line splitting the towns into two groups: the cheapest cable crossing that line is always safe to buy (<b>cut property</b>). Kruskal buys the cheapest cable anywhere that doesn't close a loop; Prim grows one network by always adding its cheapest outgoing cable.</p>
  </div><div>
    <div class="f">spanning tree of V vertices: exactly V − 1 edges
Kruskal: sort edges, add if no cycle   Θ(E log E)
Prim (binary heap):                     Θ(E log V)
Prim (array, dense graph):              Θ(V²)</div>
  </div></div>`,

  deep: [
    { name: "Spanning trees and MSTs",
      what: "A <b>spanning tree</b> of a connected undirected graph is a subset of edges that connects all V vertices with no cycle; it always has exactly V − 1 edges. An <b>MST</b> has the minimum total weight among all spanning trees.",
      why: "Network design (cables, roads, pipes) and as a building block: clustering, approximating the travelling salesman tour.",
      how: "Every MST algorithm adds edges one at a time while keeping the chosen set inside some MST; the cut property says which edges are safe.",
      when: "A disconnected graph has no spanning tree, only a minimum spanning forest. Weights may be negative; MST algorithms do not care." },
    { name: "The cut property",
      what: "For any cut (a split of the vertices into two non-empty sets), a lightest edge crossing the cut belongs to some MST; if it is the unique lightest, it belongs to every MST.",
      why: "It is the exchange argument behind every greedy MST algorithm.",
      how: "Proof idea: take an MST without that edge e. Adding e creates a cycle that must cross the cut again through some edge e′ with weight ≥ w(e). Swapping e′ for e gives a spanning tree that is no heavier.",
      when: "To show an edge (u, v) is in <em>every</em> MST: find a cut where it is strictly the lightest crossing edge. \"Maximum x so that edge B–C is in every MST\" means x must be strictly less than every other edge that could replace it.",
      gate: ["2025-cs1-q64"] },
    { name: "The cycle property",
      what: "For any cycle, an edge strictly heavier than every other edge on that cycle belongs to no MST.",
      why: "It tells you which edges can be thrown away; Kruskal's rejections are exactly this.",
      how: "If such an edge were in a spanning tree, removing it and adding a lighter edge from the same cycle would reconnect the tree more cheaply.",
      when: "If the heaviest edge on a cycle is tied, it may still be in some MST (but not all)." },
    { name: "Kruskal's algorithm",
      what: "Sort all edges by weight; scan them, adding an edge whenever it joins two different components (does not create a cycle).",
      why: "Each accepted edge is the lightest edge across the cut between its endpoint's component and the rest.",
      how: "Use a <b>union–find</b> (disjoint-set) structure: find(u) ≠ find(v) → accept and union. Sorting costs Θ(E log E) = Θ(E log V); union–find with path compression and union by rank is almost constant per operation.",
      when: "Natural for sparse graphs and when edges come pre-sorted. The chosen edges form a forest that becomes one tree at the end.",
      f: "Θ(E log E)   (sort) + E·α(V) (union–find)" },
    { name: "Prim's algorithm",
      what: "Start from any vertex and repeatedly add the lightest edge connecting the tree to a vertex outside it.",
      why: "Each step applies the cut property to the cut (tree, rest).",
      how: "Keep key[v] = lightest edge weight from the tree to v in a priority queue; extract the minimum, add it, and decrease keys of its neighbours.",
      when: "Binary heap: Θ(E log V). Unsorted array: Θ(V²), better for dense graphs (E ≈ V²). Fibonacci heap: Θ(E + V log V).",
      f: "array Θ(V²)    binary heap Θ(E log V)    Fibonacci heap Θ(E + V log V)" },
    { name: "Uniqueness and counting MSTs",
      what: "When the MST is unique, and how many MSTs a graph can have.",
      why: "Common true/false questions.",
      how: "If all edge weights are distinct, the MST is unique. With ties, there may be several MSTs, but they all have the same total weight and the same multiset of edge weights.",
      when: "The converse is false: a graph with repeated weights can still have a unique MST. To count MSTs with ties, look at each group of equal-weight edges and count the ways they can complete the forest." },
    { name: "How MSTs respond to weight changes",
      what: "What happens to MSTs (and, for contrast, shortest paths) when every edge weight is transformed.",
      why: "GATE asks this repeatedly; the answer depends on whether the transformation preserves the <em>order</em> of edge weights.",
      how: "MSTs depend only on the relative order of weights (Kruskal only sorts). Adding a constant to every edge, multiplying by a positive constant, or applying any strictly increasing function keeps every MST an MST.",
      when: `<p>Shortest paths are different: adding α to every edge adds α × (number of edges) to each path, which favours paths with fewer edges. A path 2 + 2 = 4 beats a direct edge 5; after adding 2 to each edge it is 8 vs 7, and the direct edge wins. Multiplying by a positive constant does preserve shortest paths.</p>`,
      gate: ["2025-cs2-q37"] },
    { name: "Related problems",
      what: "<b>Maximum spanning tree</b>: negate weights (or sort descending). <b>Minimum bottleneck spanning tree</b>: minimise the largest edge. <b>Second-best MST</b>: the best spanning tree different from the MST.",
      why: "They reuse the same greedy machinery.",
      how: "Every MST is also a minimum bottleneck spanning tree. The second-best MST differs from some MST by exactly one edge swap.",
      when: "Don't confuse the MST with a shortest-path tree: the MST minimises total edge weight; a shortest-path tree minimises each vertex's distance from one source. They are generally different trees." },
  ],

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="mst-e">Edges (u v weight)</label><input id="mst-e" value="A B 4, A C 1, B C 2, B D 5, C D 8, C E 10, D E 2, D F 6, E F 3" style="flex:1 1 22em"></div>
      <div class="row" style="margin-top:8px" id="mst-m" role="group" aria-label="Algorithm"><button data-m="k" class="on">Kruskal</button><button data-m="p">Prim</button><label for="mst-s">Prim start</label><select id="mst-s"></select></div>
      <svg id="mst-svg" width="100%" role="img" aria-label="Graph with the minimum spanning tree highlighted"></svg>
      <div class="stats" id="mst-st"></div>
      <ol class="steps" id="mst-steps"></ol>
      <p class="mute small">Sample graph (undirected). Equal weights are taken in the order written, so with ties another MST of the same weight may exist.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let m = "k";
      const run = () => {
        const G = ALGO.parseGraph(g("#mst-e").value, false); if (!G.verts.length) return;
        const sel = g("#mst-s"), cur = sel.value;
        sel.innerHTML = G.verts.map((v) => `<option${v === cur ? " selected" : ""}>${v}</option>`).join("");
        const conn = Object.keys(ALGO.bfs(G, G.verts[0]).dist).length === G.verts.length;
        let tree, total, steps;
        if (m === "k") { const r = ALGO.kruskal(G); tree = r.tree; total = r.total; steps = r.steps.map((s) => `${s.u}–${s.v} (${s.w}): ${s.take ? "<b>add</b>" : "<span class='mute'>skip, would close a cycle</span>"}`); }
        else { const r = ALGO.prim(G, sel.value || G.verts[0]); tree = r.tree; total = r.total; steps = r.tree.map((e, i) => `step ${i + 1}: lightest edge leaving the tree is ${e.u}–${e.v} (${e.w}); add ${e.v}`); }
        AUI.drawGraph(g("#mst-svg"), G, { hi: new Set(tree.map((e) => e.u + "|" + e.v)) });
        const ws = G.edges.map((e) => e.w), distinct = new Set(ws).size === ws.length;
        g("#mst-st").innerHTML = `<div><span>MST weight</span><b class="big">${total}</b></div><div><span>Edges in tree</span><b class="big">${tree.length}</b><div class="small mute">V − 1 = ${G.verts.length - 1}</div></div><div><span>Unique?</span><b class="big">${distinct ? "Yes" : "Maybe"}</b><div class="small mute">${distinct ? "all weights distinct" : "repeated weights"}</div></div>${conn ? "" : `<p class="badline" style="flex-basis:100%">Graph is disconnected: this is a spanning forest.</p>`}`;
        g("#mst-steps").innerHTML = steps.map((s) => `<li>${s}</li>`).join("");
      };
      g("#mst-m").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; m = b.dataset.m; g("#mst-m").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); run(); });
      root.querySelectorAll("#mst-e,#mst-s").forEach((el) => el.addEventListener("input", run));
      const ro = new ResizeObserver(run); ro.observe(g("#mst-svg"));
      run();
    },
  },

  examples: [
    { title: "Kruskal step by step", q: "Edges A–B 4, A–C 1, B–C 2, B–D 5, C–D 8, C–E 10, D–E 2, D–F 6, E–F 3. Find the MST.",
      steps: ["Sorted: A–C 1, B–C 2, D–E 2, E–F 3, A–B 4, B–D 5, D–F 6, C–D 8, C–E 10.", "Add A–C, B–C, D–E, E–F. A–B would close A–B–C: skip.", "Add B–D (joins {A, B, C} with {D, E, F}). Now 5 edges = V − 1: done."], ans: "Weight 1 + 2 + 2 + 3 + 5 = 13. This is the simulator's default." },
    { title: "Largest x keeping an edge in every MST", q: "Edges P–S 2, Q–S 3, P–Q 4, Q–R x, S–R 5, P–R 7. Largest integer x for which Q–R is in every MST?",
      steps: ["P, Q, S are joined by P–S 2 and Q–S 3 (P–Q 4 closes a cycle).", "R must be attached by its cheapest edge: Q–R (x), S–R (5) or P–R (7).", "Q–R is in every MST iff it is strictly the lightest edge across the cut {R} vs the rest: x &lt; 5. At x = 5 it ties with S–R, so some MST omits it."], ans: "4" },
    { title: "Adding a constant: MST vs shortest path", q: "Triangle A–B 5, A–C 2, C–B 2. Add 2 to every edge. What happens to the MST and to the shortest A→B path?",
      steps: ["Before: MST = {A–C, C–B} (4). Shortest A→B = A–C–B = 4 &lt; 5.", "After: weights 7, 4, 4. MST still {A–C, C–B} (order unchanged).", "Shortest A→B: direct 7 vs A–C–B 8: now the direct edge."], ans: "The MST stays; the shortest path changes, because paths with more edges gain more." },
  ],

  traps: [
    ["Tied weights", "With repeated weights an edge can be in some MSTs but not all; \"in every MST\" needs strict inequality."],
    ["MST ≠ shortest-path tree", "They optimise different things and are usually different trees."],
    ["Only the order of weights matters", "Increasing transformations keep MSTs; adding a constant can change shortest paths."],
    ["V − 1 edges", "Any spanning tree, minimum or not, has exactly V − 1 edges."],
    ["Prim's complexity depends on the queue", "Θ(V²) with an array, Θ(E log V) with a binary heap."],
    ["Distinct weights ⇒ unique MST", "But a unique MST does not imply distinct weights."],
  ],

  quiz: [
    { type: "nat", q: "Edges a–b 4, a–h 8, b–c 8, b–h 11, c–d 7, c–f 4, c–i 2, d–e 9, d–f 14, e–f 10, f–g 2, g–h 1, g–i 6, h–i 7. MST weight?", ans: 37, why: "Kruskal: g–h 1, c–i 2, f–g 2, a–b 4, c–f 4, c–d 7, a–h 8 (or b–c 8), d–e 9." },
    { type: "mcq", q: "Kruskal's algorithm with union–find runs in:", opts: ["Θ(V²)", "Θ(E log E)", "Θ(V + E)", "Θ(E V)"], ans: 1, why: "Dominated by sorting the edges." },
    { type: "mcq", q: "If all edge weights of a connected graph are distinct, the MST is:", opts: ["Unique", "Not necessarily unique", "Always a path", "Equal to the shortest-path tree"], ans: 0, why: "Any two MSTs would differ at a lightest differing edge, contradicting the cut property." },
    { type: "mcq", q: "An edge that is strictly the heaviest on some cycle:", opts: ["Is in every MST", "Is in no MST", "Is in some MST", "Is in the shortest-path tree"], ans: 1, why: "Cycle property." },
    { type: "nat", q: "How many edges does an MST of a connected graph with 10 vertices have?", ans: 9, why: "V − 1." },
    { type: "mcq", q: "Prim's algorithm using an adjacency matrix and a simple array for keys runs in:", opts: ["Θ(E log V)", "Θ(V²)", "Θ(V log V)", "Θ(E + V log V)"], ans: 1, why: "V extractions of Θ(V) each, plus Θ(V²) to scan the matrix." },
  ],
});
