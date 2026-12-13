TOPICS.push({
  id: "algo-graph", subject: "algo",
  name: "Graph traversals",
  short: "BFS and DFS",
  color: "green",
  what: "Representing graphs, breadth-first and depth-first search, BFS levels and shortest unweighted paths, DFS times and edge classes, and what they solve: components, cycles, bipartiteness, topological order, SCCs and tree diameter.",

  idea: `<div class="two"><div class="idea">
    <p>Exploring a maze, you can do it two ways. <b>Breadth-first</b>: send scouts one step in every direction, then one more step from all of those, like ripples in water. Everything reached in k steps is found before anything that needs k + 1, so BFS finds <b>shortest paths</b> by number of edges.</p>
    <p><b>Depth-first</b>: follow one corridor as far as it goes, back up only when stuck, try the next turn. DFS records <b>when</b> it entered and left each room, and those times reveal the graph's structure: cycles, a valid order for dependencies, and strongly connected pieces.</p>
  </div><div>
    <div class="f">BFS: queue   → levels, unweighted shortest paths
DFS: stack / recursion → d[v], f[v], edge classes
both: Θ(V + E) with adjacency lists, Θ(V²) with a matrix</div>
  </div></div>`,

  deep: [
    { name: "Representing a graph",
      what: "<b>Adjacency matrix</b>: a V × V table, entry 1 (or the weight) if the edge exists. <b>Adjacency list</b>: for each vertex, a list of its neighbours.",
      why: "The representation sets the cost of every traversal.",
      how: "Matrix: Θ(V²) space, edge test Θ(1), listing a vertex's neighbours Θ(V). List: Θ(V + E) space, edge test Θ(degree), listing neighbours Θ(degree).",
      when: "Sparse graphs (E ≪ V²): lists. Dense graphs or frequent edge tests: matrix. BFS/DFS cost Θ(V + E) with lists but Θ(V²) with a matrix." },
    { name: "Breadth-first search",
      what: "Explore from a source s in order of distance: all vertices at distance 1, then 2, and so on, using a FIFO queue.",
      why: "It computes shortest paths (fewest edges) from s to every vertex in an unweighted graph, in linear time.",
      how: `<ol><li>Mark s, dist[s] = 0, enqueue s.</li><li>Dequeue u; for each unmarked neighbour v: mark it, dist[v] = dist[u] + 1, parent[v] = u, enqueue v.</li><li>Repeat until the queue is empty.</li></ol><p>Parent pointers form the <b>BFS tree</b>, a shortest-path tree.</p>`,
      when: `<p>In an undirected graph every non-tree edge joins vertices whose BFS levels differ by at most 1 (never 2 or more, or the farther one would have been discovered earlier).</p><p>The BFS tree's height from s is the eccentricity of s, which is at least half the graph's diameter: if two vertices are 30 apart, every BFS tree has height ≥ 15.</p>`,
      gate: ["2025-cs2-q29", "2025-cs1-q43"] },
    { name: "How many BFS orders?",
      what: "BFS fixes the levels, but not the order of vertices within a level: that depends on the order neighbours are listed.",
      why: "Questions ask whether a given sequence is a valid BFS order, or how many valid orders exist.",
      how: "A sequence is a valid BFS order if each vertex's parent (its first-visited neighbour) appears earlier, and vertices come out in the same order their parents did. Counting: multiply the number of ways to order each group of children discovered together.",
      when: "If the source is adjacent to all k other vertices, all of them are discovered at once in any order: k! orders. The 2023 question (source ∅ adjacent to all 7 other subsets) is exactly this: 7! = 5,040.",
      gate: ["2023-q56"] },
    { name: "Depth-first search and its timestamps",
      what: "Explore as deep as possible before backtracking. DFS records a discovery time d[v] when it first reaches v and a finish time f[v] when all of v's descendants are done.",
      why: "The nested intervals [d, f] encode the DFS forest and expose cycles and dependency order.",
      how: "Recursive DFS(u): d[u] = ++time; for each unvisited neighbour v: parent[v] = u, DFS(v); f[u] = ++time. Restart from any unvisited vertex until all are visited.",
      when: "<b>Parenthesis theorem</b>: for any u, v the intervals [d[u], f[u]] and [d[v], f[v]] are either disjoint or one contains the other; v is a descendant of u iff d[u] &lt; d[v] &lt; f[v] &lt; f[u]." },
    { name: "Classifying edges",
      what: "Relative to a DFS forest: <b>tree</b> edges (to an undiscovered vertex), <b>back</b> edges (to an ancestor still being explored), <b>forward</b> edges (to an already finished descendant), <b>cross</b> edges (everything else).",
      why: "Edge classes answer structural questions directly.",
      how: "When exploring u → v: v unvisited → tree; v visited but not finished → back; v finished and d[u] &lt; d[v] → forward; v finished and d[v] &lt; d[u] → cross.",
      when: `<p>A directed graph has a cycle iff DFS finds a back edge.</p><p>In an <b>undirected</b> graph DFS produces only tree and back edges: there are no forward or cross edges, because any edge to an already-seen vertex goes to an ancestor or descendant.</p>`,
      gate: ["2025-cs2-q29"] },
    { name: "What traversals solve",
      what: "Problems answered by one BFS or DFS in Θ(V + E).",
      why: "Many questions are these problems in disguise.",
      how: `<ul><li><b>Connected components</b>: run BFS or DFS from each unvisited vertex; each run is one component.</li><li><b>Cycle detection</b>: undirected: a non-tree edge to a non-parent; directed: a back edge.</li><li><b>Bipartite check</b>: 2-colour by BFS levels; an edge within one level means an odd cycle.</li><li><b>Tree diameter</b>: BFS from any vertex to the farthest vertex u, then BFS from u; the farthest distance found is the diameter.</li></ul>`,
      when: "The double-BFS trick works for trees (and gives a correct diameter only for trees in general).",
      gate: ["2025-cs2-q59"] },
    { name: "Topological sort",
      what: "A linear order of a directed acyclic graph's vertices in which every edge goes from earlier to later.",
      why: "Scheduling with dependencies: build order, course prerequisites, instruction scheduling.",
      how: "<b>DFS method</b>: list vertices in decreasing finish time. <b>Kahn's method</b>: repeatedly output a vertex with in-degree 0 and delete its outgoing edges. Both Θ(V + E).",
      when: "Exists iff the graph has no cycle. It is unique iff consecutive vertices in it are joined by edges (a Hamiltonian path); otherwise count orders by how many choices you have at each step." },
    { name: "Strongly connected components",
      what: "Maximal sets of vertices in a directed graph where each can reach every other.",
      why: "Collapsing each SCC to a single vertex turns any directed graph into a DAG, which simplifies many problems.",
      how: "<b>Kosaraju</b>: (1) DFS on G, record finish times; (2) build the transpose Gᵀ; (3) DFS on Gᵀ in decreasing finish order; each tree found is one SCC. Θ(V + E).",
      when: "The component graph (one node per SCC) is always a DAG." },
  ],

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="gt-e">Edges</label><input id="gt-e" value="A B, A C, B D, C D, C E, D F, E F" style="flex:1 1 20em"></div>
      <div class="row" style="margin-top:8px"><label><input type="checkbox" id="gt-d" style="min-height:auto"> Directed</label><label for="gt-s">Start</label><select id="gt-s"></select>
        <span class="row" id="gt-m" role="group" aria-label="Traversal"><button data-m="bfs" class="on">BFS</button><button data-m="dfs">DFS</button></span></div>
      <svg id="gt-svg" width="100%" role="img" aria-label="Graph with the traversal tree highlighted"></svg>
      <div class="stats" id="gt-st"></div>
      <div class="scroll"><table><thead id="gt-h"></thead><tbody id="gt-rows"></tbody></table></div>
      <p class="small" id="gt-extra"></p>
      <p class="mute small">Sample graph. Write edges as "u v" (add a number for a weight; ignored here). Neighbours are visited in alphabetical order. Highlighted edges form the BFS or DFS tree; labels show distance (BFS) or d/f times (DFS).</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let mode = "bfs";
      const run = () => {
        const G = ALGO.parseGraph(g("#gt-e").value, g("#gt-d").checked); if (!G.verts.length) return;
        const sel = g("#gt-s"), cur = sel.value;
        sel.innerHTML = G.verts.map((v) => `<option${v === cur ? " selected" : ""}>${v}</option>`).join("");
        const s = sel.value || G.verts[0];
        if (mode === "bfs") {
          const r = ALGO.bfs(G, s), hi = new Set(Object.entries(r.par).filter(([, p]) => p).map(([v, p]) => p + "|" + v));
          AUI.drawGraph(g("#gt-svg"), G, { hi, label: Object.fromEntries(Object.entries(r.dist).map(([v, d]) => [v, "d=" + d])), weights: false });
          const unreached = G.verts.filter((v) => !(v in r.dist));
          g("#gt-st").innerHTML = `<div><span>Visit order</span><b class="big mono">${r.order.join(" ")}</b></div><div><span>Farthest distance</span><b class="big">${Math.max(...Object.values(r.dist))}</b></div>${unreached.length ? `<div><span>Not reachable</span><b class="big">${unreached.join(" ")}</b></div>` : ""}`;
          g("#gt-h").innerHTML = `<tr><th>Vertex</th><th>Distance</th><th>Parent</th></tr>`;
          g("#gt-rows").innerHTML = r.order.map((v) => `<tr><td><b>${v}</b></td><td>${r.dist[v]}</td><td>${r.par[v] ?? "–"}</td></tr>`).join("");
        } else {
          const r = ALGO.dfs(G, s), hi = new Set(r.cls.filter((c) => c[2] === "tree").map((c) => c[0] + "|" + c[1]));
          AUI.drawGraph(g("#gt-svg"), G, { hi, label: Object.fromEntries(G.verts.map((v) => [v, r.d[v] + "/" + r.f[v]])), weights: false });
          const counts = {}; r.cls.forEach((c) => (counts[c[2]] = (counts[c[2]] || 0) + 1));
          g("#gt-st").innerHTML = `<div><span>Visit order</span><b class="big mono">${r.order.join(" ")}</b></div>${Object.entries(counts).map(([k, n]) => `<div><span>${k} edges</span><b class="big">${n}</b></div>`).join("")}`;
          g("#gt-h").innerHTML = `<tr><th>Edge</th><th>Class</th></tr>`;
          g("#gt-rows").innerHTML = r.cls.map((c) => `<tr><td class="mono">${c[0]} ${G.directed ? "→" : "–"} ${c[1]}</td><td>${c[2]}</td></tr>`).join("");
        }
        const t = G.directed ? ALGO.topo(G) : null;
        g("#gt-extra").innerHTML = G.directed ? (t ? `<b>Topological order</b> (Kahn, alphabetical ties): ${t.join(" → ")}` : `<b class="badline">Has a cycle: no topological order.</b>`) : "";
      };
      g("#gt-m").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; mode = b.dataset.m; g("#gt-m").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); run(); });
      root.querySelectorAll("#gt-e,#gt-d,#gt-s").forEach((el) => el.addEventListener("input", run));
      const ro = new ResizeObserver(run); ro.observe(g("#gt-svg"));
      run();
    },
  },

  examples: [
    { title: "BFS levels", q: "Undirected edges A–B, A–C, B–D, C–D, C–E, D–F, E–F. BFS from A with neighbours in alphabetical order: visit order and distances?",
      steps: ["Queue A. Dequeue A: discover B, C (distance 1).", "Dequeue B: discover D (2). Dequeue C: D is seen; discover E (2).", "Dequeue D: discover F (3). E, F: nothing new.", "Non-tree edges C–D (levels 1, 2) and E–F (2, 3) join adjacent levels, as they must."], ans: "A B C D E F; distances 0, 1, 1, 2, 2, 3. This is the simulator's default." },
    { title: "DFS times and edge classes", q: "Directed edges u→v, u→x, x→v, v→y, y→x, w→y, w→z, z→z. DFS from u, then from the next unvisited vertex, neighbours alphabetical. Classify the edges.",
      steps: ["u (d 1) → v (2) → y (3) → x (4); x→v goes to v, still open: back edge. x finishes (5), y (6), v (7). u→x: x finished and discovered after u: forward. u finishes (8).", "Restart at w (9): w→y: y finished, discovered before w: cross. w→z: tree, z (10); z→z: back (self-loop). z finishes (11), w (12)."], ans: "Tree: u→v, v→y, y→x, w→z. Back: x→v, z→z. Forward: u→x. Cross: w→y. Paste the edges and tick Directed to check." },
    { title: "Counting topological orders", q: "How many topological orders does the DAG a→c, b→c, c→d, c→e have?",
      steps: ["a and b have no incoming edges and must both precede c: 2 orders for them.", "c comes next (it is the only vertex that can).", "d and e both depend only on c: 2 orders for them."], ans: "2 × 2 = 4" },
  ],

  traps: [
    ["Matrix vs list cost", "BFS/DFS are Θ(V + E) with adjacency lists but Θ(V²) with a matrix."],
    ["DFS trees are not shortest-path trees", "Only BFS gives shortest (fewest-edge) paths."],
    ["Undirected DFS", "No cross or forward edges, only tree and back."],
    ["BFS order is not unique", "Count orders within each group of simultaneously discovered children."],
    ["Topological order exists only for DAGs", "Any back edge means a cycle and no order."],
    ["Diameter by double BFS", "Valid for trees; in general graphs it can underestimate."],
  ],

  quiz: [
    { type: "mcq", q: "Time for BFS on a graph stored as adjacency lists:", opts: ["Θ(V)", "Θ(E)", "Θ(V + E)", "Θ(V²)"], ans: 2, why: "Each vertex is dequeued once and each list scanned once." },
    { type: "mcq", q: "A back edge found during DFS of a directed graph means:", opts: ["The graph is disconnected", "The graph has a cycle", "The graph is a tree", "Nothing in particular"], ans: 1, why: "It leads to an ancestor on the current path." },
    { type: "mcq", q: "Which edge types can a DFS of an undirected graph produce?", opts: ["Tree and cross only", "Tree and back only", "Tree, back and forward", "All four"], ans: 1, why: "An edge to a visited vertex always goes to an ancestor or descendant." },
    { type: "nat", q: "How many topological orderings does the DAG a→b, a→c, b→d, c→d have?", ans: 2, why: "a first, d last, b and c in either order." },
    { type: "nat", q: "A BFS of a connected graph with 50 vertices produces a BFS tree with how many edges?", ans: 49, why: "Any spanning tree has V − 1 edges." },
    { type: "mcq", q: "Shortest paths (fewest edges) from one source in an unweighted graph are best found by:", opts: ["DFS", "BFS", "Dijkstra with a Fibonacci heap", "Floyd–Warshall"], ans: 1, why: "BFS does it in Θ(V + E)." },
  ],
});
