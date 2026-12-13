TOPICS.push({
  id: "algo-dc", subject: "algo",
  name: "Divide and conquer",
  short: "Divide and conquer",
  color: "red",
  what: "Split a problem into independent smaller copies, solve them recursively, combine: merge sort, quicksort, counting inversions, max–min, fast multiplication, fast exponentiation and linear-time selection.",

  idea: `<div class="two"><div class="idea">
    <p>To count the votes of a whole country, split the ballots by state, let each state count (by splitting further into districts), then add up the totals. No one ever handles the whole pile.</p>
    <p>That is <b>divide and conquer</b>: <b>divide</b> into smaller instances of the same problem, <b>conquer</b> each recursively (small enough ones directly), <b>combine</b> the answers. Its cost is always a recurrence T(n) = aT(n/b) + (divide + combine cost), so the previous chapter tells you the running time.</p>
    <p>The gain comes from making the combine step cheap (merging is linear) or from needing fewer subproblems than the obvious way (3 multiplications instead of 4).</p>
  </div><div>
    <div class="f">merge sort      2T(n/2) + n   → Θ(n log n)
binary search   T(n/2) + 1    → Θ(log n)
Karatsuba       3T(n/2) + n   → Θ(n^1.585)
Strassen        7T(n/2) + n²  → Θ(n^2.807)</div>
  </div></div>`,

  deep: [
    { name: "The paradigm, and when it pays",
      what: "Divide the input into subproblems of the same kind, solve them recursively, and combine their solutions.",
      why: "When subproblems are independent and the combine step is cheap, total work drops from the naive cost; it also parallelises naturally.",
      how: "Design questions: how to split (halves? around a pivot?), what the base case is, and how to combine in as little time as possible. Then write and solve the recurrence.",
      when: "If subproblems overlap (the same smaller instance is solved again and again, as in naive Fibonacci), divide and conquer does exponential repeated work: use dynamic programming instead." },
    { name: "Merge sort and the merge step",
      what: "Sort each half recursively, then merge two sorted lists by repeatedly taking the smaller front element.",
      why: "The merge is linear, so the whole sort is Θ(n log n) on every input.",
      how: "Merging lists of sizes m and n takes at least min(m, n) comparisons (one list runs out first, all smaller) and at most m + n − 1. The recursion has log₂ n levels, each doing ≤ n work.",
      when: "Comparisons for merge sort on n = 2ᵏ items are at most n log₂ n − n + 1. It is stable and is the method of choice for linked lists and external sorting.",
      f: "merge comparisons: min(m, n) … m + n − 1\nT(n) = 2T(n/2) + n − 1  →  n log₂ n − n + 1 worst case" },
    { name: "Quicksort's recurrences",
      what: "How the pivot position decides quicksort's running time.",
      why: "It explains both the worst case and why quicksort is fast in practice.",
      how: `<ul><li>Worst (pivot always at an end): T(n) = T(n − 1) + Θ(n) = Θ(n²).</li><li>Best (pivot in the middle): T(n) = 2T(n/2) + Θ(n) = Θ(n log n).</li><li>Any constant split, e.g. always 1 : 9: T(n) = T(n/10) + T(9n/10) + n is still Θ(n log n) (depth log_{10/9} n).</li><li>Random pivot: expected Θ(n log n), about 1.39 n log₂ n comparisons.</li></ul>`,
      when: "Even a lopsided but proportional split is fine; only splits like (n − 1, 0) or (n − c, c) every time are bad." },
    { name: "Counting inversions",
      what: "The number of pairs i &lt; j with A[i] &gt; A[j]: a measure of how unsorted an array is.",
      why: "Comparing two rankings (recommendation systems, voting) and knowing the exact cost of insertion/bubble sort both need it.",
      how: "Run merge sort; when merging, every time an element is taken from the right half while k elements remain in the left half, add k (all of them are larger and earlier). Total Θ(n log n) instead of Θ(n²) pair checks.",
      when: "A sorted array has 0 inversions, a reversed one n(n−1)/2." },
    { name: "Maximum and minimum together",
      what: "Find both the largest and smallest element with as few comparisons as possible.",
      why: "A classic example where divide and conquer saves a constant factor: 1.5n instead of 2n.",
      how: "T(n) = 2T(n/2) + 2 with T(2) = 1, T(1) = 0. The two halves report (max, min); combine with one comparison for the max and one for the min. Solving gives 3n/2 − 2 for n a power of 2, the same as the pairwise method.",
      when: "Know the exact formula ⌈3n/2⌉ − 2; GATE asks it." },
    { name: "Fast multiplication: Karatsuba and Strassen",
      what: "<b>Karatsuba</b> multiplies two n-digit numbers with 3 half-size multiplications instead of 4. <b>Strassen</b> multiplies n × n matrices with 7 half-size products instead of 8.",
      why: "Reducing the number of subproblems lowers the exponent: log₂ 3 ≈ 1.585 and log₂ 7 ≈ 2.807.",
      how: "Karatsuba: with x = a·10ᵐ + b, y = c·10ᵐ + d, compute ac, bd and (a + b)(c + d); the middle term is (a + b)(c + d) − ac − bd. Extra additions are linear (or n² for matrices), so case 1 of the master theorem applies.",
      when: "The number of recursive calls (a) matters far more than the combine cost here: going from 8 to 7 products changes n³ to n^2.81.",
      f: "T(n) = 3T(n/2) + Θ(n)  → Θ(n^log₂3) = Θ(n^1.585)\nT(n) = 7T(n/2) + Θ(n²) → Θ(n^log₂7) = Θ(n^2.807)" },
    { name: "Fast exponentiation",
      what: "Compute xⁿ with Θ(log n) multiplications by repeated squaring.",
      why: "Naive multiplication needs n − 1 multiplications; cryptography needs huge exponents.",
      how: "xⁿ = (x^(n/2))² if n is even, x·(x^((n−1)/2))² if odd. Equivalently, read n in binary: one squaring per bit after the first, plus one extra multiplication per additional 1 bit.",
      when: "Multiplications = (number of bits − 1) + (number of 1 bits − 1). x¹⁶: 4. x¹³ (1101): 3 + 2 = 5." },
    { name: "Selection in linear time",
      what: "Find the k-th smallest element without sorting.",
      why: "Sorting costs Θ(n log n); selection can be done in Θ(n).",
      how: "<b>Quickselect</b>: partition around a pivot and recurse into only the side containing position k: expected Θ(n), worst Θ(n²). <b>Median of medians</b>: groups of 5, take medians, recursively find their median as the pivot; it guarantees a 3:7 split, so T(n) ≤ T(n/5) + T(7n/10) + O(n) = Θ(n) worst case.",
      when: "The worst-case-linear version works because 1/5 + 7/10 &lt; 1: the subproblem sizes shrink geometrically." },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Merge sort, level by level</h3>
      <div class="row"><label for="ms-a">Array</label><input id="ms-a" value="38, 27, 43, 3, 9, 82, 10, 5" style="flex:1 1 18em"></div>
      <div class="stats" id="ms-st"></div>
      <div id="ms-tree" class="scroll"></div>
      <h3>Fast exponentiation</h3>
      <div class="row"><label for="fe-n">Exponent n</label><input id="fe-n" type="number" min="1" value="13"></div>
      <div class="stats" id="fe-out"></div>
      <p class="mute small">Sample values. Inversions are counted during the merges: taking an element from the right half adds the number of elements still waiting in the left half.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const run = () => {
        const a = g("#ms-a").value.split(/[\s,]+/).filter(Boolean).map(Number).filter(Number.isFinite).slice(0, 16);
        if (!a.length) return;
        const down = [], up = []; let cmp = 0, inv = 0;
        const rec = (arr, d) => {
          (down[d] = down[d] || []).push(arr);
          if (arr.length <= 1) { (up[d] = up[d] || []).push({ arr, c: 0 }); return arr; }
          const m = Math.ceil(arr.length / 2), L = rec(arr.slice(0, m), d + 1), R = rec(arr.slice(m), d + 1);
          const out = []; let i = 0, j = 0, c = 0;
          while (i < L.length && j < R.length) { c++; if (L[i] <= R[j]) out.push(L[i++]); else { inv += L.length - i; out.push(R[j++]); } }
          out.push(...L.slice(i), ...R.slice(j)); cmp += c;
          (up[d] = up[d] || []).push({ arr: out, c });
          return out;
        };
        rec(a, 0);
        const box = (x, extra = "") => `<span class="mono small" style="flex:none;padding:4px 6px;border-radius:4px;background:var(--bg);white-space:nowrap">[${x.join(" ")}]${extra}</span>`;
        g("#ms-tree").innerHTML = `<p class="small"><b>Divide</b></p>` + down.map((lv, d) => `<div class="row" style="gap:6px;flex-wrap:nowrap;margin:4px 0"><span class="small mute" style="width:4.5em;flex:none">depth ${d}</span>${lv.map((x) => box(x)).join("")}</div>`).join("") +
          `<p class="small"><b>Combine</b> (bottom up, comparisons in each merge)</p>` + up.map((lv, d) => [d, lv]).reverse().map(([d, lv]) => `<div class="row" style="gap:6px;flex-wrap:nowrap;margin:4px 0"><span class="small mute" style="width:4.5em;flex:none">depth ${d}</span>${lv.map((x) => box(x.arr, x.c ? ` <b style="color:var(--c)">${x.c}</b>` : "")).join("")}</div>`).join("");
        g("#ms-st").innerHTML = `<div><span>Merge comparisons</span><b class="big">${cmp}</b><div class="small mute">bound n⌈log₂ n⌉ − 2^⌈log₂ n⌉ + 1 = ${a.length * Math.ceil(Math.log2(a.length)) - 2 ** Math.ceil(Math.log2(a.length)) + 1}</div></div><div><span>Inversions found</span><b class="big">${inv}</b></div><div><span>Depth</span><b class="big">${down.length - 1}</b></div>`;
      };
      const fe = () => {
        const n = Math.max(1, Math.floor(+g("#fe-n").value || 1)), b = n.toString(2), ones = (b.match(/1/g) || []).length;
        const steps = []; let e = 1;
        for (let i = 1; i < b.length; i++) { e *= 2; steps.push("x^" + e); if (b[i] === "1") { e += 1; steps.push("x^" + e); } }
        g("#fe-out").innerHTML = `<div><span>n in binary</span><b class="big mono">${b}</b></div><div><span>Multiplications</span><b class="big">${b.length - 1 + ones - 1}</b><div class="small mute">${b.length - 1} squarings + ${ones - 1} extra</div></div><div><span>Naive</span><b class="big">${n - 1}</b></div><p class="small" style="flex-basis:100%;margin:0">x → ${steps.join(" → ") || "x"}</p>`;
      };
      g("#ms-a").addEventListener("input", run); g("#fe-n").addEventListener("input", fe);
      run(); fe();
    },
  },

  examples: [
    { title: "Inversions by merging", q: "Count inversions of [2, 4, 1, 3, 5] using the merge step.",
      steps: ["Split [2, 4, 1] and [3, 5]; [2, 4, 1] splits into [2, 4] and [1].", "Merge [2, 4] with [1]: 1 is taken from the right while 2 elements wait on the left → +2. Result [1, 2, 4].", "Merge [1, 2, 4] with [3, 5]: 3 is taken while 4 waits → +1. 5 taken with nothing waiting → +0.", "Total 3: (2,1), (4,1), (4,3)."], ans: "3" },
    { title: "Linear-time selection's recurrence", q: "Why does T(n) ≤ T(n/5) + T(7n/10) + cn solve to Θ(n)?",
      steps: ["The recursion tree's level sums shrink by the factor 1/5 + 7/10 = 9/10 each level.", "Total ≤ cn (1 + 0.9 + 0.81 + …) = 10cn."], ans: "Θ(n), because the subproblem fractions sum to less than 1." },
    { title: "Counting multiplications in fast exponentiation", q: "How many multiplications does repeated squaring use for x¹³?",
      steps: ["13 = 1101 in binary: 4 bits, three 1s.", "Squarings: 4 − 1 = 3 (x², x⁴, x⁸ style steps). Extra multiplications by x: 3 − 1 = 2.", "Sequence: x → x² → x³ → x⁶ → x¹² → x¹³."], ans: "5 (versus 12 naively). This is the calculator's default." },
  ],

  traps: [
    ["Overlapping subproblems", "If the same subproblem recurs, divide and conquer repeats work; that is a DP problem."],
    ["Constant-ratio splits are fine", "Quicksort with an always-1:9 split is still Θ(n log n)."],
    ["Merge comparison bounds", "Merging m and n sorted items costs between min(m, n) and m + n − 1 comparisons."],
    ["The count of subproblems sets the exponent", "Karatsuba and Strassen win by reducing a, not by a cheaper combine."],
    ["Median of medians groups of 5", "With groups of 3 the fractions sum to 1 and the bound becomes n log n."],
    ["Max and min: 3n/2 − 2", "Not 2n − 2, and not n − 1."],
  ],

  quiz: [
    { type: "mcq", q: "The recurrence for merge sort is:", opts: ["T(n) = T(n − 1) + n", "T(n) = 2T(n/2) + n", "T(n) = T(n/2) + 1", "T(n) = 2T(n/2) + 1"], ans: 1, why: "Two half-size sorts plus a linear merge." },
    { type: "nat", q: "Worst-case comparisons to merge sorted lists of 5 and 7 elements?", ans: 11, why: "m + n − 1." },
    { type: "nat", q: "Best-case comparisons to merge sorted lists of 5 and 7 elements?", ans: 5, why: "If all 5 come before all 7, the shorter list empties after 5 comparisons." },
    { type: "mcq", q: "Strassen's matrix multiplication runs in:", opts: ["Θ(n³)", "Θ(n^2.807)", "Θ(n² log n)", "Θ(n^1.585)"], ans: 1, why: "T(n) = 7T(n/2) + Θ(n²)." },
    { type: "mcq", q: "If quicksort's pivot always splits the array 1 : 9, the running time is:", opts: ["Θ(n)", "Θ(n log n)", "Θ(n²)", "Θ(n log² n)"], ans: 1, why: "Depth log_{10/9} n, Θ(n) work per level." },
    { type: "nat", q: "Multiplications needed by repeated squaring to compute x¹⁶?", ans: 4, why: "x², x⁴, x⁸, x¹⁶." },
  ],
});
