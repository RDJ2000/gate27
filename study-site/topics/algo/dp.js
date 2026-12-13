TOPICS.push({
  id: "algo-dp", subject: "algo",
  name: "Dynamic programming",
  short: "DP",
  color: "amber",
  what: "Solve each subproblem once and reuse it: recognising overlapping subproblems, designing the state and recurrence, filling tables, and the classics (LCS, 0/1 knapsack, matrix-chain order, LIS, coin change, edit distance).",

  idea: `<div class="two"><div class="idea">
    <p>Computing Fibonacci(40) by plain recursion recomputes Fibonacci(20) over ten thousand times. If you simply <b>write each answer down the first time</b> and look it up afterwards, the work collapses from exponential to linear.</p>
    <p>That is <b>dynamic programming</b>: when a problem breaks into subproblems that <b>overlap</b>, and the best answer is built from best answers to subproblems (<b>optimal substructure</b>), store subproblem answers in a table and fill it in an order where everything you need is already there.</p>
    <p>The hard part is never the table; it is choosing the <b>state</b> (what a subproblem is) and the <b>recurrence</b> (how its answer depends on smaller ones).</p>
  </div><div>
    <div class="f">time = number of states × work per state
LCS:       m·n states × O(1)  = Θ(mn)
knapsack:  n·W states × O(1)  = Θ(nW)
chain:     n² states  × O(n)  = Θ(n³)</div>
  </div></div>`,

  deep: [
    { name: "When to use DP",
      what: "A problem is a DP candidate if it has <b>optimal substructure</b> (an optimal solution contains optimal solutions to subproblems) and <b>overlapping subproblems</b> (the same subproblems recur many times).",
      why: "Divide and conquer assumes subproblems are independent and recomputes shared ones; greedy commits to one choice without comparing. DP tries every choice but solves each subproblem only once.",
      how: "Ask: \"what is the last decision?\" (include the last item or not; where is the last split; does the last character match). The answer to that question is the recurrence.",
      when: "If the number of distinct subproblems is small (polynomial) but plain recursion revisits them exponentially often, DP is the fix." },
    { name: "Memoization vs tabulation",
      what: "<b>Top-down memoization</b>: write the natural recursion and cache results. <b>Bottom-up tabulation</b>: fill a table in an order where dependencies come first.",
      why: "Same asymptotic time; they differ in convenience and constants.",
      how: "Memoization computes only the states actually reached and is easy to write; tabulation avoids recursion overhead and makes space savings easy (keep only the previous row).",
      when: "Running time = (number of distinct states) × (time per state), for both. Fibonacci: n states × O(1) = Θ(n) instead of Θ(φⁿ)." },
    { name: "Longest common subsequence",
      what: "The longest sequence that appears in both strings in order (not necessarily contiguously).",
      why: "Diff tools, DNA alignment and many exam questions.",
      how: `<p>L[i][j] = LCS length of the first i characters of X and the first j of Y.</p><ul><li>X[i] = Y[j]: L[i][j] = L[i−1][j−1] + 1.</li><li>Otherwise: L[i][j] = max(L[i−1][j], L[i][j−1]).</li></ul><p>Trace back from L[m][n] to recover one LCS.</p>`,
      when: "Θ(mn) time and space (Θ(min(m, n)) space for the length alone). Several different LCS strings can have the same length; questions usually ask the length.",
      f: "L[i][j] = L[i−1][j−1] + 1            if X[i] = Y[j]\n        = max(L[i−1][j], L[i][j−1])  otherwise" },
    { name: "0/1 knapsack",
      what: "Choose a subset of items (weights wᵢ, values vᵢ) with total weight ≤ W and maximum value.",
      why: "The basic resource-allocation DP, and the classic case where greedy fails.",
      how: "K[i][c] = best value using the first i items with capacity c = max(K[i−1][c], K[i−1][c − wᵢ] + vᵢ) when wᵢ ≤ c.",
      when: "Θ(nW) is <b>pseudo-polynomial</b>: polynomial in the value of W, exponential in its bit length. The problem is NP-hard in general.",
      f: "K[i][c] = max(K[i−1][c], vᵢ + K[i−1][c − wᵢ])" },
    { name: "Matrix-chain multiplication",
      what: "Choose the parenthesisation of A₁A₂…Aₙ (Aᵢ is d₍ᵢ₋₁₎ × dᵢ) that minimises scalar multiplications.",
      why: "The order can change the cost enormously: (10×30)(30×5)(5×60) costs 4,500 one way and 27,000 the other.",
      how: "m[i][j] = min over i ≤ k &lt; j of m[i][k] + m[k+1][j] + d₍ᵢ₋₁₎·dₖ·dⱼ, with m[i][i] = 0. Fill by increasing chain length.",
      when: "Θ(n³) time, Θ(n²) space. Multiplying a p×q by a q×r matrix costs p·q·r scalar multiplications.",
      f: "m[i][j] = min_k ( m[i][k] + m[k+1][j] + d(i−1)·d(k)·d(j) )" },
    { name: "Longest increasing subsequence",
      what: "The longest subsequence whose elements increase (or do not decrease).",
      why: "A one-dimensional DP that appears in disguise, e.g. \"fewest elements to change to make the array sorted\" = n − length of the longest non-decreasing subsequence (the kept elements must already be in order).",
      how: "L[i] = 1 + max(L[j]) over j &lt; i with A[j] ≤ A[i] (strictly &lt; for increasing). Θ(n²); Θ(n log n) with patience sorting and binary search.",
      when: "Check whether the problem wants strictly increasing or non-decreasing; with duplicates they differ.",
      gate: ["2024-cs2-q35"] },
    { name: "Coin change and subset sum",
      what: "<b>Minimum coins</b> to make amount A; <b>number of ways</b> to make A; <b>subset sum</b>: can some subset reach exactly S?",
      why: "They show the two common state shapes: one-dimensional over amounts, two-dimensional over items × amounts.",
      how: "Min coins: C[a] = 1 + min over coins c ≤ a of C[a − c]. Ways (order-free): loop coins outer, amounts inner, W[a] += W[a − c]. Subset sum: S[i][s] = S[i−1][s] or S[i−1][s − xᵢ].",
      when: "Coins {1, 5, 6, 9}, amount 11: greedy gives 9 + 1 + 1 (3 coins), DP finds 5 + 6 (2)." },
    { name: "Edit distance",
      what: "Minimum insertions, deletions and substitutions to turn string X into Y.",
      why: "Spell checkers and sequence alignment; another two-string table like LCS.",
      how: "E[i][j] = E[i−1][j−1] if X[i] = Y[j], else 1 + min(E[i−1][j] (delete), E[i][j−1] (insert), E[i−1][j−1] (substitute)). Base: E[i][0] = i, E[0][j] = j.",
      when: "Θ(mn). With only insertions and deletions allowed, edit distance = m + n − 2·LCS." },
    { name: "Graph DPs",
      what: "Shortest-path algorithms that are dynamic programs.",
      why: "Seeing them as DP explains their structure and running times.",
      how: "<b>Bellman–Ford</b>: dᵏ(v) = shortest path using ≤ k edges; k = 1 … n − 1. <b>Floyd–Warshall</b>: D⁽ᵏ⁾[i][j] = min(D⁽ᵏ⁻¹⁾[i][j], D⁽ᵏ⁻¹⁾[i][k] + D⁽ᵏ⁻¹⁾[k][j]), using only intermediate vertices 1 … k. Θ(n³).",
      when: "Shortest paths in a DAG: relax in topological order, Θ(V + E). Details in the Shortest paths chapter." },
  ],

  sim: {
    html: `<div class="sim">
      <div class="row" id="dp-tab" role="group" aria-label="Problem"><button data-t="lcs" class="on">LCS</button><button data-t="knap">0/1 knapsack</button><button data-t="mcm">Matrix chain</button><button data-t="lis">Longest non-decreasing</button></div>
      <div class="row" style="margin-top:10px" id="dp-in"></div>
      <div class="stats" id="dp-st"></div>
      <div class="scroll" id="dp-table"></div>
      <p class="mute small">Sample inputs. Highlighted cells are the ones on the traced-back solution.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let t = "lcs";
      const inputs = {
        lcs: `<label for="dp-x">X</label><input id="dp-x" value="ABCBDAB" style="width:10em"><label for="dp-y">Y</label><input id="dp-y" value="BDCABA" style="width:10em">`,
        knap: `<label for="dp-w">Weights</label><input id="dp-w" value="1, 3, 4, 5" style="width:9em"><label for="dp-v">Values</label><input id="dp-v" value="1, 4, 5, 7" style="width:9em"><label for="dp-c">Capacity</label><input id="dp-c" type="number" min="0" max="40" value="7">`,
        mcm: `<label for="dp-d">Dimensions d₀ … dₙ</label><input id="dp-d" value="10, 30, 5, 60" style="width:14em">`,
        lis: `<label for="dp-a">Array</label><input id="dp-a" value="2, 5, 3, 1, 4, 2, 6" style="width:16em">`,
      };
      const nums = (id) => g(id).value.split(/[\s,]+/).filter(Boolean).map(Number).filter(Number.isFinite);
      const cell = (v, on, head) => `<td style="text-align:center;${on ? "background:var(--c);color:var(--on);font-weight:800" : ""}${head ? ";font-weight:800" : ""}">${v}</td>`;
      const run = () => {
        if (t === "lcs") {
          const x = g("#dp-x").value.slice(0, 14), y = g("#dp-y").value.slice(0, 14), r = ALGO.lcs(x, y), on = new Set(r.path.map((p) => p.join(",")));
          g("#dp-st").innerHTML = `<div><span>LCS length</span><b class="big">${r.len}</b></div><div><span>One LCS</span><b class="big mono">${r.s || "—"}</b></div><div><span>Table cells</span><b class="big">${(x.length + 1) * (y.length + 1)}</b></div>`;
          g("#dp-table").innerHTML = `<table><tr><th></th><th>∅</th>${[...y].map((c) => `<th>${c}</th>`).join("")}</tr>${r.L.map((row, i) => `<tr><th>${i ? x[i - 1] : "∅"}</th>${row.map((v, j) => cell(v, on.has(i + "," + j))).join("")}</tr>`).join("")}</table>`;
        } else if (t === "knap") {
          const w = nums("#dp-w").slice(0, 10), v = nums("#dp-v").slice(0, w.length), W = Math.min(40, Math.max(0, Math.floor(+g("#dp-c").value || 0)));
          if (w.length !== v.length || !w.length) return;
          const r = ALGO.knap01(w, v, W);
          g("#dp-st").innerHTML = `<div><span>Best value</span><b class="big">${r.best}</b></div><div><span>Items taken</span><b class="big">${r.take.map((i) => i + 1).join(", ") || "none"}</b><div class="small mute">weights ${r.take.map((i) => w[i]).join(" + ") || 0}</div></div>`;
          const on = new Set(); let c = W; for (let i = w.length; i > 0; i--) { on.add(i + "," + c); if (r.K[i][c] !== r.K[i - 1][c]) c -= w[i - 1]; }
          g("#dp-table").innerHTML = `<table><tr><th>item \\ cap</th>${Array.from({ length: W + 1 }, (_, c) => `<th>${c}</th>`).join("")}</tr>${r.K.map((row, i) => `<tr><th>${i ? `${i} (w${w[i - 1]}, v${v[i - 1]})` : "none"}</th>${row.map((x, c) => cell(x, on.has(i + "," + c))).join("")}</tr>`).join("")}</table>`;
        } else if (t === "mcm") {
          const d = nums("#dp-d").slice(0, 9); if (d.length < 3) return;
          const r = ALGO.mcm(d), n = d.length - 1;
          g("#dp-st").innerHTML = `<div><span>Minimum multiplications</span><b class="big">${r.best.toLocaleString()}</b></div><div><span>Best order</span><b class="big mono">${r.order}</b></div>`;
          g("#dp-table").innerHTML = `<table><tr><th>m[i][j]</th>${Array.from({ length: n }, (_, j) => `<th>j=${j + 1}</th>`).join("")}</tr>${Array.from({ length: n }, (_, i) => `<tr><th>i=${i + 1}</th>${Array.from({ length: n }, (_, j) => (j < i ? "<td></td>" : cell(r.M[i + 1][j + 1].toLocaleString() + (j > i ? `<div class="small mute">k=${r.S[i + 1][j + 1]}</div>` : ""), i === 0 && j === n - 1))).join("")}</tr>`).join("")}</table>`;
        } else {
          const a = nums("#dp-a").slice(0, 20); if (!a.length) return;
          const r = ALGO.lnds(a);
          g("#dp-st").innerHTML = `<div><span>Longest non-decreasing</span><b class="big">${r.len}</b><div class="small mute">${r.seq.join(", ")}</div></div><div><span>Fewest elements to change to sort</span><b class="big">${a.length - r.len}</b></div>`;
          g("#dp-table").innerHTML = `<table><tr><th>i</th>${a.map((_, i) => `<th>${i}</th>`).join("")}</tr><tr><th>A[i]</th>${a.map((x) => cell(x, false, true)).join("")}</tr><tr><th>L[i]</th>${r.L.map((x) => cell(x, false)).join("")}</tr></table>`;
        }
      };
      const show = () => { g("#dp-in").innerHTML = inputs[t]; g("#dp-in").querySelectorAll("input").forEach((el) => el.addEventListener("input", run)); run(); };
      g("#dp-tab").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; t = b.dataset.t; g("#dp-tab").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); show(); });
      show();
    },
  },

  examples: [
    { title: "LCS by table", q: "Find the length of the LCS of X = ABCBDAB and Y = BDCABA, and one LCS.",
      steps: ["Fill L[i][j] row by row: on a match take the diagonal + 1, otherwise the larger of up and left.", "L[7][6] = 4.", "Trace back from the corner following matches diagonally: one LCS is BCBA (others: BDAB, BCAB)."], ans: "4, e.g. BCBA. The LCS tab shows the table and the traced path." },
    { title: "0/1 knapsack", q: "Weights 1, 3, 4, 5; values 1, 4, 5, 7; capacity 7. Best value?",
      steps: ["K[i][c] = max(skip item i, take it).", "Row 4 at capacity 7: skip item 4 → K[3][7] = 9 (items 2 + 3: weight 7, value 9); take item 4 → 7 + K[3][2] = 7 + 1 = 8.", "Best is 9."], ans: "9, with items 2 and 3." },
    { title: "Matrix-chain order matters", q: "A₁ (10×30), A₂ (30×5), A₃ (5×60). Cost of (A₁A₂)A₃ and A₁(A₂A₃)?",
      steps: ["(A₁A₂): 10·30·5 = 1,500, giving 10×5; then ×A₃: 10·5·60 = 3,000. Total 4,500.", "(A₂A₃): 30·5·60 = 9,000, giving 30×60; then A₁×: 10·30·60 = 18,000. Total 27,000."], ans: "4,500 vs 27,000: the first order is 6 times cheaper." },
  ],

  traps: [
    ["Subsequence ≠ substring", "LCS characters need not be contiguous."],
    ["Pseudo-polynomial", "Θ(nW) depends on the numeric value of W, not on the input length."],
    ["Chain cost formula", "A p×q times q×r product costs p·q·r scalar multiplications."],
    ["Strict vs non-decreasing", "Longest increasing and longest non-decreasing differ when values repeat."],
    ["Count states, then work per state", "That product is the running time; don't count only the table size for matrix chain (n² cells × n choices)."],
    ["Greedy vs DP", "If a greedy counterexample exists (0/1 knapsack, odd coins), use DP."],
  ],

  quiz: [
    { type: "nat", q: "Length of the longest common subsequence of AGGTAB and GXTXAYB?", ans: 4, why: "GTAB." },
    { type: "nat", q: "Minimum scalar multiplications for matrices of dimensions 40×20, 20×30, 30×10, 10×30?", ans: 26000, why: "Best order (A₁(A₂A₃))A₄: 6,000 + 8,000 + 12,000." },
    { type: "nat", q: "0/1 knapsack, capacity 10; weights 5, 4, 6, 3; values 10, 40, 30, 50. Maximum value?", ans: 90, why: "Items of weight 4 and 3: 40 + 50." },
    { type: "mcq", q: "The standard DP for LCS of strings of lengths m and n takes:", opts: ["Θ(m + n)", "Θ(mn)", "Θ(2^(m+n))", "Θ((m + n) log(m + n))"], ans: 1, why: "mn cells, O(1) each." },
    { type: "mcq", q: "The Θ(nW) knapsack algorithm is called pseudo-polynomial because:", opts: ["It is randomised", "Its time depends on the numeric value of W, which can be exponential in the input size", "It uses greedy choices", "It only works for small n"], ans: 1, why: "W takes only log W bits to write." },
    { type: "nat", q: "Fewest coins from {1, 5, 6, 9} to make 11?", ans: 2, why: "5 + 6. Greedy would use 9 + 1 + 1." },
  ],
});
