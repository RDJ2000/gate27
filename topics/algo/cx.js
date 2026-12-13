TOPICS.push({
  id: "algo-cx", subject: "algo",
  name: "Asymptotic analysis",
  short: "Complexity",
  color: "red",
  what: "How to measure an algorithm by how its cost grows with input size: O, Ω, Θ, o and ω, comparing functions, counting loops, and best, worst and average cases.",

  idea: `<div class="two"><div class="idea">
    <p>Timing a program in seconds tells you about one machine and one input. What we really want to know is: <b>if the input doubles, what happens to the work?</b> Linear work doubles, quadratic work quadruples, exponential work squares.</p>
    <p>Asymptotic notation keeps only that shape. It drops constant factors (machine speed, compiler) and lower-order terms (they stop mattering for large n). 3n² + 100n + 7 and n² have the same shape: <b>Θ(n²)</b>.</p>
    <p>Then comparing algorithms is comparing shapes, and for large inputs the shape always wins: a Θ(n log n) sort on a slow machine beats a Θ(n²) sort on a fast one once n is big enough.</p>
  </div><div>
    <div class="f">1 &lt; log log n &lt; log n &lt; √n &lt; n &lt; n log n
  &lt; n² &lt; n³ &lt; n^(log n) &lt; 2ⁿ &lt; 3ⁿ &lt; n! &lt; nⁿ</div>
    <div class="analogy">Read \"&lt;\" as \"grows strictly slower than\" (little-o). The simulator below ranks any set of these at a chosen n, and shows when small inputs disagree with the asymptotic order.</div>
  </div></div>`,

  deep: [
    { name: "Why count operations, and why only the growth",
      what: "The <b>running time</b> of an algorithm is the number of basic operations (comparisons, assignments, arithmetic) it performs, as a function T(n) of input size n.",
      why: "Counting operations makes the measure independent of hardware. Keeping only the growth rate makes it independent of implementation details and focuses on what matters when inputs get large.",
      how: "Pick the operation that dominates (usually the innermost loop body), count how many times it runs as a function of n, then keep the highest-order term without its constant.",
      when: "For small n, constants can dominate: insertion sort beats merge sort on tiny arrays, which is why real libraries switch to it for small subarrays. Asymptotics answers \"which scales better\", not \"which is faster for n = 20\"." },
    { name: "Big-O, Big-Ω and Big-Θ",
      what: `<ul><li>f = <b>O(g)</b>: f grows no faster than g. There are c &gt; 0, n₀ with f(n) ≤ c·g(n) for all n ≥ n₀.</li><li>f = <b>Ω(g)</b>: f grows at least as fast. f(n) ≥ c·g(n) for n ≥ n₀.</li><li>f = <b>Θ(g)</b>: both. c₁g(n) ≤ f(n) ≤ c₂g(n) for n ≥ n₀.</li></ul>`,
      why: "O gives an upper bound (\"never worse than\"), Ω a lower bound (\"never better than\"), Θ the exact growth. Each answers a different question about an algorithm or a problem.",
      how: "To prove 3n² + 10n = Θ(n²): for n ≥ 10, 10n ≤ n², so 3n² ≤ 3n² + 10n ≤ 4n². Constants c₁ = 3, c₂ = 4, n₀ = 10 work.",
      when: "O is an upper bound, not necessarily tight: n = O(n²) is true. A statement like \"the worst case is O(N) and Ω(N)\" means the worst case is exactly linear, i.e. Θ(N).",
      gate: ["2024-cs1-q17", "2023-q29"] },
    { name: "Little-o and little-ω",
      what: "f = <b>o(g)</b>: f grows <em>strictly</em> slower: f(n)/g(n) → 0. f = <b>ω(g)</b>: strictly faster: f(n)/g(n) → ∞.",
      why: "They express a strict gap, like &lt; and &gt;, where O and Ω are like ≤ and ≥.",
      how: "Use limits: lim f/g = 0 → o (and O). A positive constant → Θ. ∞ → ω (and Ω).",
      when: "n = o(n²) and n = O(n²), but n is not Θ(n²) and not Ω(n²). f = Θ(g) excludes both o and ω.",
      f: "lim f/g = 0 → f = o(g)    finite > 0 → f = Θ(g)    ∞ → f = ω(g)",
      gate: ["2023-q29"] },
    { name: "Comparing two functions",
      what: "Deciding which of two functions grows faster.",
      why: "Ranking functions is the most common complexity question, and the order is not always obvious (n^(log n) vs 2ⁿ, n! vs nⁿ).",
      how: `<ol><li>Cancel common factors and compare what is left.</li><li>If still unclear, take logs: compare log f with log g. log(n^(log n)) = log²n, log(2ⁿ) = n, so 2ⁿ wins.</li><li>Use Stirling for factorials: log n! = Θ(n log n), so n! grows faster than any cⁿ but slower than nⁿ.</li></ol>`,
      when: "Taking logs preserves \"which is bigger\" but not Θ: log(n²) = Θ(log n) even though n² ≠ Θ(n). Use the log trick only to rank, then answer about the original functions." },
    { name: "Rules that save time",
      what: "Facts used constantly when simplifying.",
      why: "They let you simplify complexities without going back to definitions.",
      how: `<ul><li>Sum: f + g = Θ(max(f, g)). Product: Θ(f)·Θ(g) = Θ(fg).</li><li>Polynomials: Θ of the highest power. Log bases do not matter: log₂ n = Θ(log₁₀ n). Exponential bases do: 3ⁿ ≠ O(2ⁿ).</li><li>2ⁿ⁺¹ = Θ(2ⁿ) but 2²ⁿ = 4ⁿ ≠ O(2ⁿ).</li><li>For a polynomial f, f(n²) = Θ(f(n)²); for f = 2ⁿ, f(n²) = 2^(n²) grows much faster than f(n)² = 2^(2n).</li></ul>`,
      when: "Be careful with constants inside exponents: they matter. Constants in front never do.",
      gate: ["2022-q11"] },
    { name: "Counting loops",
      what: "Turning loop structures into T(n).",
      why: "Most complexity questions are \"how many times does this statement run\".",
      how: `<ul><li>Nested independent loops multiply: n × n = n².</li><li>Dependent inner loop (j from 1 to i): Σi = n(n+1)/2 = Θ(n²).</li><li>Multiplying or dividing the loop variable by a constant: Θ(log n) iterations.</li><li>Inner loop of length n inside a loop that halves n each time: n + n/2 + n/4 + … ≤ 2n = Θ(n) (geometric series).</li><li>Inner step j += i: n/1 + n/2 + … + n/n = n·Hₙ = Θ(n log n) (harmonic series).</li><li>i = i·i from 2: Θ(log log n) iterations.</li></ul>`,
      when: "Simulate a small n if unsure, then match the pattern; the loop counter tool below counts exactly.",
      f: "Σ i = n(n+1)/2      Σ 2^i (i ≤ k) = 2^(k+1) − 1      Σ 1/i ≈ ln n      Σ (1/2)^i < 2",
      gate: ["2023-q54"] },
    { name: "Best, worst and average case",
      what: "For a fixed n, different inputs cost different amounts. <b>Worst case</b>: the maximum over inputs of size n. <b>Best case</b>: the minimum. <b>Average case</b>: the expectation under an input distribution.",
      why: "Worst case gives a guarantee; average case describes typical behaviour; best case is rarely useful except to show a lower limit.",
      how: "Identify the input that maximises the work (reverse-sorted for insertion sort, sorted for naive quicksort) and count for it.",
      when: "Each case is a function of n with its own O, Ω and Θ. \"Quicksort is O(n²)\" (worst case) and \"quicksort is Θ(n log n) on average\" are both true. Don't confuse \"worst case\" with \"upper bound\"." },
    { name: "Space complexity",
      what: "Extra memory an algorithm uses beyond its input, as a function of n.",
      why: "Memory is often the real limit, and many trade-offs exchange time for space (hashing, DP tables, memoization).",
      how: "Count auxiliary arrays and tables, plus the recursion stack: depth × space per call. Merge sort uses Θ(n) extra; quicksort Θ(log n) stack on average, Θ(n) worst case; heap sort Θ(1).",
      when: "\"In-place\" usually means O(1) or O(log n) extra space. A DP table of size n × W is Θ(nW) space, even if only the last row is needed (which reduces it to Θ(W))." },
    { name: "Costs of common data-structure operations",
      what: "Worst-case time for basic operations on standard structures.",
      why: "Algorithm complexity often comes down to which structure you use for a step, and GATE asks these directly.",
      how: `<ul><li>Array: access Θ(1), search Θ(n) (Θ(log n) if sorted), insert in middle Θ(n).</li><li>Linked list: insert/delete at a known node Θ(1), search Θ(n); joining two lists with tail pointers Θ(1).</li><li>Binary heap: insert and extract Θ(log n), find-min Θ(1), build-heap Θ(n); merging two array heaps Θ(n) (concatenate and rebuild).</li><li>BST: search/insert Θ(h), h = Θ(n) worst case unbalanced, Θ(log n) balanced; merging two BSTs Θ(n) (flatten both in order, merge, rebuild).</li><li>Hash table: expected Θ(1), worst Θ(n).</li></ul>`,
      when: "Read whether the question says worst case or expected, and whether a BST is balanced.",
      gate: ["2025-cs2-q38"] },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Rank growth rates</h3>
      <div class="row" id="gr-pick" role="group" aria-label="Functions"></div>
      <div class="row" style="margin-top:10px"><label for="gr-n">n</label><input id="gr-n" type="range" min="1" max="7" step="0.5" value="3" style="width:14em"><b id="gr-nv"></b></div>
      <div id="gr-out" style="margin-top:12px"></div>
      <h3>Loop counter</h3>
      <div class="row"><label for="lp-k">Loop</label><select id="lp-k" style="max-width:100%"></select><label for="lp-n">n</label><input id="lp-n" type="number" min="1" max="100000" value="1024"></div>
      <pre id="lp-code" style="margin-top:10px"></pre>
      <div class="stats" id="lp-out"></div>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const names = ALGO.GROWTH.map((x) => x[0]);
      let on = new Set(["log n", "√n", "n log n", "n²", "n^(log n)", "2ⁿ", "n!"]);
      g("#gr-pick").innerHTML = names.map((n) => `<button data-n="${n}" class="${on.has(n) ? "on" : ""}" style="min-height:36px;font-size:14px;padding:0 12px">${n}</button>`).join("");
      const fmt = (l2) => (l2 < 40 ? (+(2 ** l2).toPrecision(4)).toLocaleString() : "2^" + (+l2.toPrecision(5)).toLocaleString());
      const rank = () => {
        const n = Math.round(10 ** +g("#gr-n").value); g("#gr-nv").textContent = n.toLocaleString();
        const sel = names.filter((x) => on.has(x)), o = ALGO.order(sel, n), max = Math.max(...o.map((x) => x.l2), 1);
        const asym = sel.join(" < ");
        const same = o.map((x) => x.name).join(" < ") === asym;
        g("#gr-out").innerHTML = o.map((x) => `<div class="row" style="flex-wrap:nowrap;margin:4px 0"><b style="width:7em;flex:none">${x.name}</b><div style="flex:1;background:var(--bg);border-radius:4px"><div style="height:20px;border-radius:4px;background:var(--c);width:${Math.max(0.5, (Math.max(x.l2, 0) / max) * 100)}%"></div></div><span class="small mono" style="width:11em;text-align:right;flex:none">${fmt(x.l2)}</span></div>`).join("") +
          `<p class="small">Bars are on a log scale (length ∝ log₂ f(n)). Asymptotic order: <b>${asym}</b>. ${same ? "At this n the values already follow it." : `<span class="badline">At this n the order differs:</span> small inputs can disagree with the asymptotic ranking. Slide n up.`}</p>`;
      };
      g("#gr-pick").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; on.has(b.dataset.n) ? on.delete(b.dataset.n) : on.add(b.dataset.n); b.classList.toggle("on"); rank(); });
      g("#gr-n").addEventListener("input", rank);
      const LOOPS = [
        ["Two independent loops", "for (i = 1; i <= n; i++)\n  for (j = 1; j <= n; j++)\n    x++;", (n) => n * n, "n²", "Θ(n²)"],
        ["Dependent inner loop", "for (i = 1; i <= n; i++)\n  for (j = 1; j <= i; j++)\n    x++;", (n) => (n * (n + 1)) / 2, "n(n+1)/2", "Θ(n²)"],
        ["Doubling loop", "for (i = 1; i < n; i *= 2)\n  x++;", (n) => { let c = 0; for (let i = 1; i < n; i *= 2) c++; return c; }, "⌈log₂ n⌉", "Θ(log n)"],
        ["Linear outer, doubling inner", "for (i = 1; i <= n; i++)\n  for (j = 1; j < n; j *= 2)\n    x++;", (n) => { let c = 0; for (let j = 1; j < n; j *= 2) c++; return n * c; }, "n·⌈log₂ n⌉", "Θ(n log n)"],
        ["Halving outer, linear inner", "while (n > 1) {\n  for (i = 1; i <= n; i++) x++;\n  n = n / 2;\n}", (n) => { let c = 0; for (let m = n; m > 1; m = Math.floor(m / 2)) c += m; return c; }, "n + n/2 + n/4 + … < 2n", "Θ(n)"],
        ["Harmonic inner step", "for (i = 1; i <= n; i++)\n  for (j = 1; j <= n; j += i)\n    x++;", (n) => { let c = 0; for (let i = 1; i <= n; i++) c += Math.floor((n - 1) / i) + 1; return c; }, "Σ ⌈n/i⌉ ≈ n ln n", "Θ(n log n)"],
        ["Squaring loop", "for (i = 2; i < n; i = i * i)\n  x++;", (n) => { let c = 0; for (let i = 2; i < n; i = i * i) c++; return c; }, "≈ log₂ log₂ n", "Θ(log log n)"],
      ];
      g("#lp-k").innerHTML = LOOPS.map((l, i) => `<option value="${i}">${l[0]}</option>`).join("");
      const loop = () => {
        const L = LOOPS[+g("#lp-k").value], n = Math.min(100000, Math.max(1, +g("#lp-n").value || 1));
        g("#lp-code").textContent = L[1];
        g("#lp-out").innerHTML = `<div><span>x++ runs</span><b class="big">${L[2](n).toLocaleString()}</b></div><div><span>Closed form</span><b class="big" style="font-size:22px">${L[3]}</b></div><div><span>Growth</span><b class="big">${L[4]}</b></div>`;
      };
      g("#lp-k").addEventListener("change", loop); g("#lp-n").addEventListener("input", loop);
      rank(); loop();
    },
  },

  examples: [
    { title: "Ordering tricky functions", q: "Arrange in increasing order of growth: 2ⁿ, n^(log n), n¹⁰, n!, (log n)!",
      steps: ["Take log₂ of each: n, log² n, 10 log n, Θ(n log n), and log((log n)!) = Θ(log n · log log n).", "Order the logs: 10 log n &lt; log n log log n &lt; log² n &lt; n &lt; n log n.", "So n¹⁰ &lt; (log n)! &lt; n^(log n) &lt; 2ⁿ &lt; n!."], ans: "n¹⁰, (log n)!, n^(log n), 2ⁿ, n!" },
    { title: "A harmonic loop", q: "How many times does the body run? <code>for (i = 1; i &lt;= n; i++) for (j = 1; j &lt;= n; j += i) x++;</code>",
      steps: ["For a fixed i the inner loop runs about n / i times.", "Total ≈ n(1 + 1/2 + 1/3 + … + 1/n) = n·Hₙ.", "Hₙ ≈ ln n, so the total is Θ(n log n)."], ans: "Θ(n log n) (the loop counter's \"Harmonic inner step\")." },
    { title: "Proving a Θ bound from the definition", q: "Show 3n² + 10n + 5 = Θ(n²) with explicit constants.",
      steps: ["Lower: 3n² + 10n + 5 ≥ 3n² for all n ≥ 1, so c₁ = 3.", "Upper: for n ≥ 11, 10n + 5 ≤ n², so the sum ≤ 4n²; c₂ = 4, n₀ = 11."], ans: "c₁ = 3, c₂ = 4, n₀ = 11." },
  ],

  traps: [
    ["O is not tight", "n = O(n²) is true. If a question asks for the best bound, it means Θ."],
    ["Exponent constants matter", "2ⁿ⁺¹ = Θ(2ⁿ) but 2²ⁿ = 4ⁿ is not O(2ⁿ)."],
    ["Log base never matters", "log₂ n and log₁₀ n differ by a constant factor; but 2^(log₂ n) = n while 2^(log₄ n) = √n."],
    ["Logs rank, they don't preserve Θ", "log f vs log g tells you which grows faster, not whether they are Θ of each other."],
    ["Worst case ≠ O", "The worst-case running time is a function; it has its own O, Ω and Θ."],
    ["Geometric inner loops", "n + n/2 + n/4 + … is Θ(n), not Θ(n log n)."],
  ],

  quiz: [
    { type: "mcq", q: "Which function is O(n) but not Θ(n)?", opts: ["3n + 7", "n log n", "log n", "n/1000"], ans: 2, why: "log n grows slower; the others are linear (or faster, n log n)." },
    { type: "mcq", q: "log₂ n compared with log₁₀ n:", opts: ["log₂ n = o(log₁₀ n)", "They are Θ of each other", "log₂ n = ω(log₁₀ n)", "Not comparable"], ans: 1, why: "log₂ n = log₁₀ n / log₁₀ 2, a constant factor." },
    { type: "msq", q: "Which are true?", opts: ["2ⁿ⁺¹ = O(2ⁿ)", "2²ⁿ = O(2ⁿ)", "n! = O(nⁿ)", "nⁿ = O(n!)"], ans: [0, 2], why: "2²ⁿ = 4ⁿ outgrows 2ⁿ; n! ≤ nⁿ always, and nⁿ/n! → ∞." },
    { type: "nat", q: "How many times does x++ run for n = 10? <code>for (i = 1; i &lt;= n; i++) for (j = 1; j &lt;= i; j++) x++;</code>", ans: 55, why: "1 + 2 + … + 10 = 55." },
    { type: "nat", q: "How many times does the body of <code>for (i = 1; i &lt; 1024; i *= 2)</code> run?", ans: 10, why: "i = 1, 2, 4, …, 512: ten values." },
    { type: "mcq", q: "Best possible worst-case bound for checking whether an array of N integers contains a given value (unsorted)?", opts: ["Θ(1)", "Θ(log N)", "Θ(N)", "Θ(N log N)"], ans: 2, why: "Any algorithm must look at every element in the worst case (the value could be the one unread)." },
  ],
});
