TOPICS.push({
  id: "algo-revision", subject: "algo",
  name: "Revision sheet",
  short: "Revision",
  color: "ink",
  what: "Every formula, bound and must-remember fact from the Algorithms chapters on one page, then a mixed self-check.",
  extra: [
    ["sheet", "Everything on one page", `<div class="sheet">
      <div class="blk" style="--k:var(--red)"><h3>Asymptotics</h3><ul>
        <li>1 &lt; log log n &lt; log n &lt; √n &lt; n &lt; n log n &lt; n² &lt; n^(log n) &lt; 2ⁿ &lt; n! &lt; nⁿ.</li>
        <li>lim f/g: 0 → o, constant → Θ, ∞ → ω. Rank by comparing logs.</li>
        <li>Log bases don't matter; exponent constants do (4ⁿ ≠ O(2ⁿ)).</li>
        <li>Σi = Θ(n²); n + n/2 + … = Θ(n); Σ n/i = Θ(n log n); i = i² loop: Θ(log log n).</li></ul></div>
      <div class="blk" style="--k:var(--blue)"><h3>Recurrences</h3><ul>
        <li>Master: compare log_b a with k in aT(n/b) + nᵏlogᵖn. Bigger leaves → n^(log_b a); equal → ×log n; root → f(n).</li>
        <li>T(n−1) + n → n². 2T(n−1) + 1 → 2ⁿ. aT(n−b) + nᵏ, a &gt; 1 → nᵏ a^(n/b).</li>
        <li>√n recursion: depth log log n. T(n) = √n T(√n) + n → n log log n.</li>
        <li>Characteristic roots: solve for constants before reading the growth.</li></ul></div>
      <div class="blk" style="--k:var(--amber)"><h3>Searching and hashing</h3><ul>
        <li>Binary search worst ⌊log₂ n⌋ + 1. Bitonic search Θ(log n).</li>
        <li>max n − 1; max+min ⌈3n/2⌉ − 2; second max n + ⌈log₂ n⌉ − 2.</li>
        <li>α = n/m. Chaining 1 + α. Open addressing unsuccessful ≤ 1/(1 − α).</li>
        <li>Linear: primary clustering. Quadratic: secondary. Double: (h₁ + i·h₂) mod m, h₂ ≠ 0.</li>
        <li>Adversarial keys: universal hashing.</li></ul></div>
      <div class="blk" style="--k:var(--green)"><h3>Sorting</h3><ul>
        <li>Insertion: best n−1, worst n(n−1)/2; shifts = inversions. Bubble swaps = inversions.</li>
        <li>Selection: always n(n−1)/2 comparisons, ≤ n − 1 swaps.</li>
        <li>Merge Θ(n log n), stable, Θ(n) space. Quick worst Θ(n²) (sorted, end pivot), avg Θ(n log n).</li>
        <li>Heap: build Θ(n), sort Θ(n log n), in-place, unstable.</li>
        <li>Lower bound ⌈log₂ n!⌉. Counting Θ(n + k), radix Θ(d(n + k)).</li></ul></div>
      <div class="blk" style="--k:var(--red)"><h3>Divide and conquer</h3><ul>
        <li>Merge of m, n: min(m, n) … m + n − 1 comparisons.</li>
        <li>Karatsuba n^1.585; Strassen n^2.807.</li>
        <li>xⁿ: (bits − 1) squarings + (ones − 1) multiplies.</li>
        <li>Median of medians: T(n/5) + T(7n/10) + n = Θ(n).</li></ul></div>
      <div class="blk" style="--k:var(--blue)"><h3>Greedy</h3><ul>
        <li>Activity selection: earliest finish. Fractional knapsack: by v/w.</li>
        <li>Huffman: merge two smallest; total bits = sum of merges.</li>
        <li>Optimal merge pattern = Huffman. 0/1 knapsack and odd coins need DP.</li></ul></div>
      <div class="blk" style="--k:var(--amber)"><h3>Dynamic programming</h3><ul>
        <li>Time = states × work per state.</li>
        <li>LCS Θ(mn). 0/1 knapsack Θ(nW) pseudo-polynomial. Matrix chain Θ(n³), cost p·q·r.</li>
        <li>Fewest changes to sort = n − longest non-decreasing subsequence.</li>
        <li>Edit distance Θ(mn).</li></ul></div>
      <div class="blk" style="--k:var(--green)"><h3>Graphs</h3><ul>
        <li>BFS/DFS Θ(V + E) lists, Θ(V²) matrix. BFS = unweighted shortest paths.</li>
        <li>Undirected DFS: tree and back edges only. Directed cycle ⇔ back edge.</li>
        <li>BFS non-tree edges: levels differ by ≤ 1. Tree diameter: double BFS.</li>
        <li>MST: V − 1 edges; cut property; Kruskal Θ(E log E); Prim Θ(E log V) / Θ(V²).</li>
        <li>+α to all edges: MSTs stay, shortest paths may change.</li>
        <li>Dijkstra (≥ 0 weights) Θ((V+E) log V); Bellman–Ford Θ(VE); DAG Θ(V + E); Floyd Θ(V³).</li></ul></div>
    </div>`],
  ],
  quiz: [
    { type: "mcq", q: "T(n) = 8T(n/2) + n²", opts: ["Θ(n²)", "Θ(n² log n)", "Θ(n³)", "Θ(n³ log n)"], ans: 2, why: "log₂ 8 = 3 > 2." },
    { type: "nat", q: "Swaps made by bubble sort on 10 distinct numbers in descending order?", ans: 45, why: "All 45 pairs are inverted." },
    { type: "nat", q: "Edges in a spanning tree of a connected graph with 25 vertices?", ans: 24, why: "V − 1." },
    { type: "mcq", q: "Which algorithm gives wrong answers in the presence of a negative edge (no negative cycle)?", opts: ["Bellman–Ford", "Floyd–Warshall", "Dijkstra", "DAG relaxation"], ans: 2, why: "It never revisits settled vertices." },
    { type: "nat", q: "Huffman coding of frequencies 1, 1, 2, 4: total bits?", ans: 14, why: "Merges 1 + 1 = 2, 2 + 2 = 4, 4 + 4 = 8; sum of merges 2 + 4 + 8 = 14 (depths 3, 3, 2, 1: 3 + 3 + 4 + 4)." },
    { type: "mcq", q: "Best worst-case comparison-sort bound:", opts: ["Θ(n)", "Θ(n log n)", "Θ(n log log n)", "Θ(n²)"], ans: 1, why: "Decision-tree lower bound log₂ n!." },
  ],
});
