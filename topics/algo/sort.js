TOPICS.push({
  id: "algo-sort", subject: "algo",
  name: "Sorting",
  short: "Sorting",
  color: "green",
  what: "The classic sorts (insertion, selection, bubble, merge, quick, heap) and their exact costs, stability and in-place properties, the Ω(n log n) lower bound, and linear-time sorts that beat it.",

  idea: `<div class="two"><div class="idea">
    <p>Sorting a hand of cards, most people pick up cards one by one and slide each into place among the ones already held: that is <b>insertion sort</b>. It is great when the hand is almost sorted and slow when it is reversed, because every card must slide past all the others.</p>
    <p>Faster sorts avoid comparing everything with everything. <b>Merge sort</b> splits the pile, sorts halves, and zips them together. <b>Quicksort</b> picks a pivot and throws smaller cards left and larger right. <b>Heapsort</b> keeps the largest card on top of a heap and peels it off. All three get to n log n, which is provably the best any comparison sort can do.</p>
  </div><div>
    <div class="f">insertion / bubble swaps = number of inversions
any comparison sort: ≥ ⌈log₂ n!⌉ = Ω(n log n) comparisons</div>
    <div class="analogy">An <b>inversion</b> is a pair in the wrong order. Swapping neighbours fixes exactly one inversion, which is why insertion and bubble sort move elements once per inversion.</div>
  </div></div>`,

  deep: [
    { name: "Properties that matter: stable, in-place, adaptive",
      what: "<b>Stable</b>: equal keys keep their original relative order. <b>In-place</b>: O(1) (or O(log n)) extra memory. <b>Adaptive</b>: faster on nearly sorted input. <b>Comparison-based</b>: learns about the order only by comparing pairs.",
      why: "The right sort depends on these, not just on Θ: stability matters when sorting by one key after another; in-place matters for large data; adaptivity matters for almost-sorted data.",
      how: "Stable: insertion, bubble, merge, counting, radix. Not stable: selection, quick, heap (as usually implemented). In-place: insertion, selection, bubble, quick, heap. Not in-place: merge (Θ(n)), counting.",
      when: "Radix sort works only because its per-digit sort is stable." },
    { name: "Insertion sort",
      what: "Grow a sorted prefix: take the next element and shift larger elements right until its place is found.",
      why: "Simple, stable, in-place, and very fast on small or nearly sorted inputs.",
      how: "For i = 1 … n−1: key = A[i]; shift A[j] right while A[j] &gt; key; place key. Each shift removes exactly one inversion.",
      when: "Best case (sorted): n − 1 comparisons, Θ(n). Worst case (reversed): n(n−1)/2 comparisons and shifts, Θ(n²). Number of shifts = number of inversions. Used inside fast library sorts for small subarrays.",
      f: "shifts = inversions; worst n(n−1)/2, best 0" },
    { name: "Selection sort",
      what: "Repeatedly find the minimum of the unsorted part and swap it into place.",
      why: "Makes at most n − 1 swaps, which matters when writes are expensive.",
      how: "Pass i scans A[i..n−1] for the minimum (n − 1 − i comparisons) and swaps it to position i.",
      when: "Always n(n−1)/2 comparisons, even on sorted input (not adaptive). Not stable: the long-distance swap can jump an element over an equal one." },
    { name: "Bubble sort",
      what: "Repeatedly sweep the array swapping adjacent out-of-order pairs; each pass bubbles the largest remaining element to the end.",
      why: "Mostly a teaching algorithm, but GATE asks its exact counts.",
      how: "Pass i compares n − 1 − i adjacent pairs. Each swap removes exactly one inversion, so the total number of swaps equals the number of inversions. With an early-exit flag, a pass with no swaps stops the sort.",
      when: "Reverse-sorted input of n distinct items: every pair is inverted, so swaps = n(n−1)/2 (30 items → 435). With early exit, sorted input costs one pass: Θ(n).",
      gate: ["2025-cs1-q33"] },
    { name: "Merge sort",
      what: "Split in half, sort each half recursively, merge the two sorted halves.",
      why: "Guaranteed Θ(n log n) on every input, and stable.",
      how: "Merging two sorted lists of total length n takes at most n − 1 comparisons. T(n) = 2T(n/2) + Θ(n) = Θ(n log n). (Details in Divide and conquer.)",
      when: "Needs Θ(n) extra memory for arrays; natural for linked lists and external (disk) sorting. Not adaptive in its basic form." },
    { name: "Quicksort",
      what: "Choose a pivot, partition so smaller elements are left of it and larger right, then sort both sides recursively.",
      why: "In-place with small constants; the fastest general-purpose sort in practice.",
      how: "Lomuto partition with the last element as pivot: scan j from lo to hi − 1, moving elements ≤ pivot to the front; then swap the pivot into place. n − 1 comparisons per partition of n elements.",
      when: "Worst case Θ(n²) when the pivot is always the smallest or largest, e.g. already sorted input with first/last-element pivot (n(n−1)/2 comparisons). Average Θ(n log n); a random or median-of-three pivot makes the worst case unlikely. Not stable." },
    { name: "Heapsort",
      what: "Build a max-heap, then repeatedly swap the root (maximum) to the end and restore the heap on the rest.",
      why: "Θ(n log n) worst case <em>and</em> in-place, which neither quicksort nor merge sort gives.",
      how: "Build-heap bottom-up in Θ(n) (most nodes are near the bottom and sift down only a little). Then n − 1 extractions of Θ(log n) each.",
      when: "Not stable, and slower than quicksort in practice due to poor cache locality. A good choice when worst-case guarantees and O(1) memory both matter." },
    { name: "The Ω(n log n) lower bound",
      what: "Every comparison-based sort needs at least ⌈log₂ n!⌉ comparisons in the worst case.",
      why: "It proves merge sort and heapsort are asymptotically optimal, and tells you when to stop looking.",
      how: "Model the algorithm as a binary <b>decision tree</b>: each internal node is a comparison, each leaf an output order. All n! orders must be distinguishable, so there are at least n! leaves and height ≥ log₂ n! = Θ(n log n).",
      when: "Exact small cases: 3 elements need 3 comparisons (⌈log₂ 6⌉), 4 need 5, 5 need 7. The bound does not apply to sorts that do not compare (counting, radix).",
      f: "comparisons ≥ ⌈log₂ n!⌉ ≈ n log₂ n − 1.44 n" },
    { name: "Linear-time sorts: counting, radix, bucket",
      what: "<b>Counting sort</b>: count occurrences of each key in a range 0 … k−1, then place them. <b>Radix sort</b>: sort by each digit from least significant, with a stable sort. <b>Bucket sort</b>: spread uniformly distributed keys into n buckets and sort each.",
      why: "When keys are small integers or uniformly distributed, they beat the comparison lower bound by not comparing.",
      how: "Counting sort Θ(n + k). Radix sort of n numbers with d digits in base k: Θ(d(n + k)). Bucket sort Θ(n) expected for uniform input.",
      when: "Counting sort is impractical if the key range k is much larger than n. Radix needs a stable inner sort. These are not comparison sorts, so Ω(n log n) does not apply." },
  ],

  sim: {
    html: `<div class="sim">
      <div class="row" id="so-al" role="group" aria-label="Algorithm"><button data-a="insertion" class="on">Insertion</button><button data-a="selection">Selection</button><button data-a="bubble">Bubble</button><button data-a="quick">Quick (Lomuto)</button><button data-a="merge">Merge</button><button data-a="heap">Heap</button></div>
      <div class="row" style="margin-top:10px"><label for="so-a">Array</label><input id="so-a" value="38, 27, 43, 3, 9, 82, 10" style="flex:1 1 18em"><button id="so-rev">Reverse sorted</button><button id="so-sorted">Already sorted</button></div>
      <div class="stats" id="so-st"></div>
      <div id="so-steps" class="scroll"></div>
      <p class="mute small">Sample array. Highlighted cells are the ones placed or merged in that step. Swaps for insertion sort count element shifts; merge sort moves elements without swaps.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      let al = "insertion";
      const arr = () => g("#so-a").value.split(/[\s,]+/).filter(Boolean).map(Number).filter(Number.isFinite).slice(0, 16);
      const run = () => {
        const a = arr(); if (!a.length) return;
        const r = ALGO.sortTrace(a, al), n = a.length;
        g("#so-st").innerHTML = `<div><span>Comparisons</span><b class="big">${r.cmp}</b></div><div><span>${al === "insertion" ? "Shifts" : "Swaps"}</span><b class="big">${r.swp}</b></div><div><span>Inversions in input</span><b class="big">${ALGO.inversions(a)}</b></div><div><span>Lower bound ⌈log₂ n!⌉</span><b class="big">${Math.ceil(Array.from({ length: n }, (_, i) => Math.log2(i + 1)).reduce((s, x) => s + x, 0) - 1e-9)}</b></div>`;
        const row = (vals, mark, note) => `<div class="row" style="gap:3px;flex-wrap:nowrap;margin:4px 0">${vals.map((v, j) => `<span class="mono small" style="flex:none;min-width:2.6em;text-align:center;padding:4px 2px;border-radius:4px;${mark.includes(j) ? "background:var(--c);color:var(--on);font-weight:800" : "background:var(--bg)"}">${v}</span>`).join("")}<span class="small" style="flex:none;margin-left:8px">${note}</span></div>`;
        g("#so-steps").innerHTML = row(a, [], "input") + r.snaps.map((s) => row(s.arr, s.mark, s.note)).join("");
      };
      g("#so-al").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; al = b.dataset.a; g("#so-al").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); run(); });
      g("#so-a").addEventListener("input", run);
      g("#so-rev").addEventListener("click", () => { g("#so-a").value = arr().sort((x, y) => y - x).join(", "); run(); });
      g("#so-sorted").addEventListener("click", () => { g("#so-a").value = arr().sort((x, y) => x - y).join(", "); run(); });
      run();
    },
  },

  examples: [
    { title: "Counting swaps without simulating", q: "How many swaps does bubble sort make on [3, 1, 4, 1, 5, 9, 2, 6]?",
      steps: ["Each adjacent swap removes exactly one inversion, so swaps = inversions.", "Count pairs (i &lt; j) with A[i] &gt; A[j]: 3 &gt; 1, 1, 2 (3); 4 &gt; 1, 2 (2); 5 &gt; 2 (1); 9 &gt; 2, 6 (2). The two 1s are equal, not inverted.", "Total 3 + 2 + 1 + 2 = 8."], ans: "8 (insertion sort also makes 8 shifts)." },
    { title: "Quicksort's worst case", q: "Quicksort with the last element as pivot runs on the sorted array 1 … 8. How many comparisons?",
      steps: ["The pivot is always the largest remaining element, so each partition peels off one element.", "Partitions of size 8, 7, …, 2 cost 7 + 6 + … + 1 comparisons."], ans: "28 = n(n−1)/2. Press \"Already sorted\" with Quick selected to see each partition." },
    { title: "Minimum comparisons to sort 5 items", q: "What is the smallest number of comparisons that any algorithm needs in the worst case to sort 5 distinct items?",
      steps: ["There are 5! = 120 possible orders.", "A decision tree of height h has at most 2ʰ leaves: 2⁶ = 64 &lt; 120 ≤ 128 = 2⁷."], ans: "7" },
  ],

  traps: [
    ["Swaps = inversions only for adjacent swaps", "True for bubble and insertion sort, not for selection or quick sort."],
    ["Selection sort is never adaptive", "Its comparisons are n(n−1)/2 even for sorted input."],
    ["Quicksort's worst case is sorted input", "With a first/last pivot, sorted or reverse-sorted input gives Θ(n²)."],
    ["Build-heap is linear", "Θ(n), not Θ(n log n); the heapsort total is still Θ(n log n)."],
    ["Stability of selection, quick and heap", "All three can reorder equal keys."],
    ["Lower bound applies only to comparisons", "Counting and radix sort can be linear because they inspect key values."],
  ],

  quiz: [
    { type: "mcq", q: "Which of these is stable?", opts: ["Quicksort", "Heapsort", "Merge sort", "Selection sort"], ans: 2, why: "Merging takes from the left run on ties." },
    { type: "nat", q: "How many element shifts does insertion sort perform on [5, 4, 3, 2, 1]?", ans: 10, why: "All 10 pairs are inversions." },
    { type: "mcq", q: "Best choice for an array that is already almost sorted?", opts: ["Selection sort", "Insertion sort", "Heapsort", "Quicksort with last-element pivot"], ans: 1, why: "Its cost is Θ(n + inversions)." },
    { type: "mcq", q: "Time to build a binary heap from n unordered elements (bottom-up)?", opts: ["Θ(log n)", "Θ(n)", "Θ(n log n)", "Θ(n²)"], ans: 1, why: "Σ (nodes at height h) × h = O(n)." },
    { type: "nat", q: "Minimum worst-case number of comparisons to sort 4 distinct elements?", ans: 5, why: "⌈log₂ 24⌉ = 5." },
    { type: "mcq", q: "Radix sort of n numbers, each with d digits in base k, using counting sort per digit, takes:", opts: ["Θ(n log n)", "Θ(d(n + k))", "Θ(nk)", "Θ(n^d)"], ans: 1, why: "d passes of Θ(n + k)." },
  ],
});
