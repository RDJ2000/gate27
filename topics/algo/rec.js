TOPICS.push({
  id: "algo-rec", subject: "algo",
  name: "Recurrences",
  short: "Recurrences",
  color: "blue",
  what: "Turning a recursive algorithm's cost into a recurrence and solving it: unrolling, recursion trees, the master theorem, changes of variable, and linear recurrences with characteristic equations.",

  idea: `<div class="two"><div class="idea">
    <p>A recursive algorithm's cost is described in terms of itself: merge sort on n items does two sorts of n/2 items plus n work to merge, so <b>T(n) = 2T(n/2) + n</b>. A recurrence is just that sentence written as an equation.</p>
    <p>Solving it means finding a closed form. The clearest picture is the <b>recursion tree</b>: the root does f(n) work, its a children each do f(n/b), and so on down to the leaves. Add each level, then add the levels. Whether the top level, the bottom level, or all levels equally dominate decides the answer, and that is all the master theorem says.</p>
  </div><div>
    <div class="f">T(n) = a·T(n/b) + f(n)
level i: aⁱ subproblems of size n/bⁱ
leaves:  a^(log_b n) = n^(log_b a)</div>
    <div class="analogy">Compare the work at the leaves, n^(log_b a), with the work at the root, f(n). The bigger one wins; if they tie, multiply by the number of levels, log n.</div>
  </div></div>`,

  deep: [
    { name: "Where recurrences come from",
      what: "An equation giving T(n) in terms of T on smaller inputs, plus a base case.",
      why: "It is the natural description of any recursive or divide-and-conquer algorithm, and of many counting problems.",
      how: "Write: (number of recursive calls) × T(size of each) + (work done outside the calls). Binary search: T(n) = T(n/2) + 1. Merge sort: 2T(n/2) + n. Naive Fibonacci: T(n−1) + T(n−2) + 1.",
      when: "Floors and ceilings (T(⌈n/2⌉)) and the exact base case almost never change the Θ answer, so questions usually ignore them." },
    { name: "Unrolling (iteration)",
      what: "Substitute the recurrence into itself repeatedly until a pattern appears, then sum it.",
      why: "Works for any recurrence where the pattern is visible, especially subtract-type ones like T(n − 1) that the master theorem does not cover.",
      how: "T(n) = T(n−1) + n = T(n−2) + (n−1) + n = … = T(0) + 1 + 2 + … + n = Θ(n²). T(n) = 2T(n−1) + 1 = 2ᵏT(n−k) + (2ᵏ − 1) → Θ(2ⁿ).",
      when: "Subtract-and-conquer, T(n) = aT(n − b) + Θ(nᵏ): a &lt; 1 → Θ(nᵏ); a = 1 → Θ(nᵏ⁺¹); a &gt; 1 → Θ(nᵏ a^(n/b)).",
      f: "T(n) = a·T(n − b) + Θ(n^k):  a = 1 → Θ(n^(k+1))   a > 1 → Θ(n^k · a^(n/b))" },
    { name: "Recursion trees",
      what: "A tree whose nodes are the subproblems, each labelled with the non-recursive work done there.",
      why: "It shows where the work is, handles uneven splits that the master theorem cannot, and is the intuition behind the master theorem.",
      how: "Level i has aⁱ nodes each costing f(n/bⁱ). Sum each level, then sum over levels 0 … log_b n. For T(n) = T(n/3) + T(2n/3) + n each full level costs n, and the depth is log_{3/2} n, so T = Θ(n log n).",
      when: "If level costs shrink geometrically, the root dominates (Θ(f(n))); if they grow geometrically, the leaves dominate; if they are equal, it is cost per level × number of levels." },
    { name: "The master theorem",
      what: `For T(n) = aT(n/b) + Θ(nᵏ logᵖ n) with a ≥ 1, b &gt; 1, compare log_b a with k:`,
      why: "It solves most divide-and-conquer recurrences in one step.",
      how: `<ul><li><b>Case 1</b>: log_b a &gt; k → Θ(n^(log_b a)) (leaves dominate).</li><li><b>Case 2</b>: log_b a = k → p &gt; −1: Θ(nᵏ logᵖ⁺¹ n); p = −1: Θ(nᵏ log log n); p &lt; −1: Θ(nᵏ).</li><li><b>Case 3</b>: log_b a &lt; k → Θ(nᵏ logᵖ n) for p ≥ 0 (root dominates).</li></ul>`,
      when: "It does not apply when a is not constant (√n·T(√n)), when the split is uneven (T(n/3) + T(2n/3)), or to subtract-type recurrences. For the extended form, f must be polynomial times a power of log.",
      f: "binary search  T = T(n/2) + 1      → Θ(log n)\nmerge sort     T = 2T(n/2) + n     → Θ(n log n)\nStrassen       T = 7T(n/2) + n²    → Θ(n^2.81)\n               T = 2T(n/2) + n/log n → Θ(n log log n)" },
    { name: "Changing variables",
      what: "Substituting n = 2ᵐ (or dividing T by something) to turn an unusual recurrence into a familiar one.",
      why: "Recurrences with √n, or with a non-constant number of subproblems, become master-theorem shaped after the right substitution.",
      how: `<ul><li>T(n) = 2T(√n) + log n: put m = log n, S(m) = T(2ᵐ): S(m) = 2S(m/2) + m → Θ(m log m) → T = Θ(log n · log log n).</li><li>T(n) = √n·T(√n) + n: divide by n: T(n)/n = T(√n)/√n + 1. With U(n) = T(n)/n, U(n) = U(√n) + 1 → U = Θ(log log n) (how many square roots until constant) → T = Θ(n log log n).</li></ul>`,
      when: "Spotting √n in the argument is the signal: the depth of the recursion is log log n, not log n.",
      gate: ["2024-cs1-q42"] },
    { name: "Dividing out an exponential",
      what: "For T(n) = aT(n − 1) + g(n), divide by aⁿ to make the coefficient 1.",
      why: "Turns a multiplicative recurrence into a simple sum.",
      how: "T(n) = 2T(n−1) + n2ⁿ. Divide by 2ⁿ: T(n)/2ⁿ = T(n−1)/2ⁿ⁻¹ + n. With U(n) = T(n)/2ⁿ: U(n) = U(n−1) + n = Θ(n²). So T(n) = Θ(n² 2ⁿ).",
      when: "Whenever the added term contains the same exponential as the multiplier.",
      gate: ["2025-cs1-q20"] },
    { name: "Linear recurrences and characteristic equations",
      what: "Recurrences like T(n) = c₁T(n−1) + c₂T(n−2) with constant coefficients.",
      why: "Fibonacci-type counts and some algorithm analyses produce them; their solution is a sum of exponentials.",
      how: `<ol><li>Write the characteristic equation x² = c₁x + c₂ and find its roots r₁, r₂.</li><li>Distinct roots: T(n) = A·r₁ⁿ + B·r₂ⁿ. Repeated root r: (A + Bn)rⁿ.</li><li>Fix A, B from the initial values.</li></ol>`,
      when: `<p>The growth is set by the largest root <em>with a non-zero coefficient</em>. T(n) = 5T(n−1) − 6T(n−2) has roots 2 and 3, but with T(0) = 1, T(1) = 2 the coefficient of 3ⁿ is 0, so T = 2ⁿ = Θ(2ⁿ), not Θ(3ⁿ). Always solve for the constants.</p><p>Lucas numbers (L₁ = 1, L₂ = 3) are exactly φⁿ + ψⁿ with φ, ψ = (1 ± √5)/2.</p>`,
      gate: ["2024-cs2-q15", "2023-q15"] },
    { name: "Recurrences on the binary representation",
      what: "Recurrences defined separately for even and odd n, like f(2n) and f(2n + 1).",
      why: "Each step strips one bit off n, so f is determined by n's binary digits; GATE has asked these.",
      how: "Compute f for small n, write n in binary, and look for the bit pattern. For f(1) = 1, f(2n) = 2f(n) − 1, f(2n+1) = 2f(n) + 1: each 0 bit contributes −1 and each 1 bit +1 to a doubling sum, so all-ones numbers map to themselves (f(2ⁿ − 1) = 2ⁿ − 1) and powers of two map to 1.",
      when: "Test each option on two or three small values before believing it; one counterexample kills an option.",
      gate: ["2022-q51"] },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Master theorem: T(n) = a·T(n/b) + Θ(nᵏ logᵖ n)</h3>
      <div class="row"><label for="mt-a">a</label><input id="mt-a" type="number" min="1" step="any" value="2"><label for="mt-b">b</label><input id="mt-b" type="number" min="1.01" step="any" value="2"><label for="mt-k">k</label><input id="mt-k" type="number" min="0" step="any" value="1"><label for="mt-p">p</label><input id="mt-p" type="number" step="any" value="0"></div>
      <div class="stats" id="mt-out"></div>
      <h3>Recursion tree (f(n) = nᵏ, p ignored)</h3>
      <div class="row"><label for="rt-n">n</label><input id="rt-n" type="number" min="2" value="1024" style="width:8em"></div>
      <div class="scroll"><table><thead><tr><th>Level</th><th>Subproblems</th><th>Size each</th><th>Work this level</th><th></th></tr></thead><tbody id="rt-rows"></tbody></table></div>
      <h3>Subtract and conquer: T(n) = a·T(n − b) + Θ(nᵏ)</h3>
      <div class="row"><label for="sc-a">a</label><input id="sc-a" type="number" min="0" step="any" value="1"><label for="sc-b">b</label><input id="sc-b" type="number" min="1" value="1"><label for="sc-k">k</label><input id="sc-k" type="number" min="0" value="1"></div>
      <div class="stats" id="sc-out"></div>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const run = () => {
        const a = +g("#mt-a").value, b = +g("#mt-b").value, k = +g("#mt-k").value, p = +g("#mt-p").value;
        if (!(a >= 1 && b > 1)) { g("#mt-out").innerHTML = `<p class="badline">Needs a ≥ 1 and b &gt; 1.</p>`; return; }
        const r = ALGO.master(a, b, k, p);
        g("#mt-out").innerHTML = `<div><span>log_b a</span><b class="big">${+r.e.toFixed(4)}</b></div><div><span>Case</span><b class="big">${r.kase}</b></div><div><span>T(n)</span><b class="big">${r.ans}</b></div><p class="small" style="flex-basis:100%;margin:0">${r.why}</p>`;
        const n = Math.max(2, +g("#rt-n").value || 2), L = Math.floor(Math.log(n) / Math.log(b) + 1e-9);
        const rows = []; let tot = 0;
        for (let i = 0; i <= Math.min(L, 40); i++) { const cnt = a ** i, size = n / b ** i, w = cnt * size ** k; tot += w; rows.push([i, cnt, size, w]); }
        const mx = Math.max(...rows.map((x) => x[3]));
        const f = (x) => (x >= 1e6 ? x.toExponential(2) : +x.toFixed(2)).toLocaleString();
        g("#rt-rows").innerHTML = rows.map((x) => `<tr><td>${x[0]}</td><td>${f(x[1])}</td><td>${f(x[2])}</td><td>${f(x[3])}</td><td style="width:35%"><div style="height:14px;background:var(--c);border-radius:3px;width:${Math.max(1, (x[3] / mx) * 100)}%"></div></td></tr>`).join("") + `<tr><td colspan="3"><b>Total</b></td><td><b>${f(tot)}</b></td><td class="small mute">${rows.length} levels</td></tr>`;
      };
      const sc = () => { const a = +g("#sc-a").value, b = +g("#sc-b").value || 1, k = +g("#sc-k").value; g("#sc-out").innerHTML = `<div><span>T(n)</span><b class="big">${ALGO.subtract(a, b, k)}</b></div>`; };
      root.querySelectorAll("#mt-a,#mt-b,#mt-k,#mt-p,#rt-n").forEach((el) => el.addEventListener("input", run));
      root.querySelectorAll("#sc-a,#sc-b,#sc-k").forEach((el) => el.addEventListener("input", sc));
      run(); sc();
    },
  },

  examples: [
    { title: "Master theorem, root-dominated", q: "Solve T(n) = 3T(n/4) + n log n.",
      steps: ["a = 3, b = 4, f = n log n (k = 1, p = 1).", "log₄ 3 ≈ 0.79 &lt; 1 = k: case 3, the root dominates."], ans: "Θ(n log n)" },
    { title: "Uneven split with a recursion tree", q: "Solve T(n) = T(n/3) + T(2n/3) + n.",
      steps: ["Each level of the tree splits the size n into n/3 + 2n/3 = n, so every full level costs n.", "The longest path keeps the 2/3 part: depth log_{3/2} n; the shortest log₃ n. Both are Θ(log n).", "So T is between n·log₃ n and n·log_{3/2} n."], ans: "Θ(n log n)" },
    { title: "Square-root recurrence", q: "Solve T(n) = 2T(√n) + log n.",
      steps: ["Let m = log₂ n and S(m) = T(2ᵐ). Then √n = 2^(m/2), so S(m) = 2S(m/2) + m.", "Master case 2: S(m) = Θ(m log m).", "Back to n: Θ(log n · log log n)."], ans: "Θ(log n log log n)" },
    { title: "Characteristic equation with initial values", q: "T(n) = T(n−1) + 2T(n−2), T(0) = 0, T(1) = 3. Find T(n).",
      steps: ["x² = x + 2 → roots 2 and −1. T(n) = A·2ⁿ + B(−1)ⁿ.", "T(0): A + B = 0. T(1): 2A − B = 3 → A = 1, B = −1."], ans: "T(n) = 2ⁿ − (−1)ⁿ = Θ(2ⁿ)" },
  ],

  traps: [
    ["Not every recurrence is master-shaped", "√n·T(√n), T(n/3) + T(2n/3) and T(n − 1) need other methods."],
    ["Case 2 adds a log", "Equal root and leaf work: multiply by log n (Θ(nᵏ log n), not Θ(nᵏ))."],
    ["n/log n is not polynomially smaller", "T(n) = 2T(n/2) + n/log n is Θ(n log log n) by the extended form, not Θ(n)."],
    ["Initial values can remove a root", "Solve for the constants before reading off the growth."],
    ["Depth of √n recursion", "Repeated square roots reach a constant after Θ(log log n) steps."],
    ["Subtract vs divide", "T(n) = T(n − 1) + 1 is Θ(n); T(n) = T(n/2) + 1 is Θ(log n)."],
  ],

  quiz: [
    { type: "mcq", q: "T(n) = 4T(n/2) + n²", opts: ["Θ(n²)", "Θ(n² log n)", "Θ(n³)", "Θ(n log n)"], ans: 1, why: "log₂ 4 = 2 = k: case 2." },
    { type: "mcq", q: "T(n) = T(n/2) + 1", opts: ["Θ(1)", "Θ(log n)", "Θ(n)", "Θ(n log n)"], ans: 1, why: "Binary search: log₂ 1 = 0 = k, case 2." },
    { type: "mcq", q: "T(n) = 2T(n/2) + n / log n", opts: ["Θ(n)", "Θ(n log n)", "Θ(n log log n)", "Θ(n / log n)"], ans: 2, why: "Extended case 2 with p = −1." },
    { type: "mcq", q: "T(n) = T(n − 1) + n", opts: ["Θ(n)", "Θ(n log n)", "Θ(n²)", "Θ(2ⁿ)"], ans: 2, why: "Unrolls to 1 + 2 + … + n." },
    { type: "mcq", q: "T(n) = 2T(n − 1) + 1, T(0) = 1", opts: ["Θ(n)", "Θ(n²)", "Θ(2ⁿ)", "Θ(n 2ⁿ)"], ans: 2, why: "Tower of Hanoi shape: 2ⁿ⁺¹ − 1." },
    { type: "nat", q: "T(0) = 0, T(1) = 1, T(n) = T(n−1) + T(n−2). Value of T(10)?", ans: 55, why: "Fibonacci: 0 1 1 2 3 5 8 13 21 34 55." },
  ],
});
