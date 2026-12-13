/* Algorithms questions from the GATE CS papers extracted by the gate-cs-2027 app (local-data/), official keys.
   Solutions are ours; each reaches the official key. */
window.PYQ.push(...[
  /* ---------- Asymptotic analysis ---------- */
  { paper: "2022", n: 11, marks: 1, topic: "algo-cx", type: "mcq",
    q: "Which one of the following statements is TRUE for all positive functions f(n)?",
    opts: ["f(n²) = Θ(f(n)²), when f(n) is a polynomial", "f(n²) = o(f(n)²)", "f(n²) = O(f(n)²), when f(n) is an exponential function", "f(n²) = Ω(f(n)²)"], ans: 0,
    steps: ["A: for f(n) = Θ(nᵏ), f(n²) = Θ(n²ᵏ) and f(n)² = Θ(n²ᵏ). True.", "C: f(n) = 2ⁿ gives f(n²) = 2^(n²) but f(n)² = 2^(2n); 2^(n²) is not O(2^(2n)). False.", "B fails for polynomials (they are Θ of each other, not o). D fails for f(n) = log n: f(n²) = 2 log n, but f(n)² = log² n grows faster."] },
  { paper: "2023", n: 29, marks: 1, topic: "algo-cx", type: "msq",
    q: "Let f(n) = n and g(n) = n². Which of the following statements are TRUE?",
    opts: ["f ∈ O(g)", "f ∈ Ω(g)", "f ∈ o(g)", "f ∈ Θ(g)"], ans: [0, 2],
    steps: ["n / n² → 0, so f = o(g), which also implies f = O(g).", "A function that is o(g) cannot be Ω(g) or Θ(g)."] },
  { paper: "2023", n: 54, marks: 2, topic: "algo-cx", type: "msq",
    q: `<pre><code>Function_1                      Function_2
  while n &gt; 1 do                  for i = 1 to 100 * n do
    for i = 1 to n do                x = x + 1;
      x = x + 1;                    end for
    end for
    n = floor(n/2);
  end while</code></pre>f₁(n) and f₂(n) count how many times <code>x = x + 1</code> runs. Which are TRUE?`,
    opts: ["f₁(n) ∈ Θ(f₂(n))", "f₁(n) ∈ o(f₂(n))", "f₁(n) ∈ ω(f₂(n))", "f₁(n) ∈ O(n)"], ans: [0, 3],
    steps: ["f₁ = n + n/2 + n/4 + … &lt; 2n, and ≥ n: Θ(n). (The inner loop length halves each round: a geometric series, not n log n.)", "f₂ = 100n = Θ(n).", "So f₁ = Θ(f₂) and f₁ = O(n); o and ω are both false."] },
  { paper: "2024-cs1", n: 17, marks: 1, topic: "algo-cx", type: "mcq",
    q: "To check whether an integer array of size N is sorted (ascending or descending), an algorithm makes a single pass comparing each element only with its adjacent elements. Its worst-case time complexity is:",
    opts: ["both O(N) and Ω(N)", "O(N) but not Ω(N)", "Ω(N) but not O(N)", "neither O(N) nor Ω(N)"], ans: 0,
    steps: ["In the worst case (the array really is sorted, so no early exit) the pass makes N − 1 comparisons.", "The worst-case running time is exactly linear: Θ(N), i.e. both O(N) and Ω(N)."] },
  { paper: "2025-cs2", n: 38, marks: 2, topic: "algo-cx", type: "mcq",
    q: "A meld operation combines two instances of a data structure into one. P: unsorted doubly linked list with head and tail pointers. Q: min-heap implemented using an array. R: binary search tree. Worst-case meld times for instances of size n?",
    opts: ["P: Θ(1), Q: Θ(n), R: Θ(n)", "P: Θ(1), Q: Θ(n log n), R: Θ(n)", "P: Θ(n), Q: Θ(n log n), R: Θ(n²)", "P: Θ(1), Q: Θ(n), R: Θ(n log n)"], ans: 0,
    steps: ["P: link the first list's tail to the second's head: Θ(1).", "Q: concatenate the arrays and run bottom-up build-heap: Θ(n) (and the copy alone needs Ω(n)).", "R: in-order traversal of both trees gives two sorted lists (Θ(n)), merge them (Θ(n)), build a balanced BST from the sorted list (Θ(n))."] },

  /* ---------- Recurrences ---------- */
  { paper: "2024-cs1", n: 42, marks: 2, topic: "algo-rec", type: "mcq",
    q: "T(n) = √n · T(√n) + n for n &gt; 1, T(1) = 1. Which is correct?",
    opts: ["T(n) = Θ(n log log n)", "T(n) = Θ(n log n)", "T(n) = Θ(n² log n)", "T(n) = Θ(n² log log n)"], ans: 0,
    steps: ["Divide by n: T(n)/n = T(√n)/√n + 1. Let U(n) = T(n)/n: U(n) = U(√n) + 1.", "Taking square roots repeatedly reaches a constant after Θ(log log n) steps, so U(n) = Θ(log log n).", "T(n) = n·U(n) = Θ(n log log n)."] },
  { paper: "2025-cs1", n: 20, marks: 1, topic: "algo-rec", type: "mcq",
    q: "T(n) = 2T(n − 1) + n·2ⁿ for n &gt; 0, T(0) = 1. Which is correct?",
    opts: ["Θ(n² 2ⁿ)", "Θ(n 2ⁿ)", "Θ((log n)² 2ⁿ)", "Θ(4ⁿ)"], ans: 0,
    steps: ["Divide by 2ⁿ: T(n)/2ⁿ = T(n−1)/2ⁿ⁻¹ + n.", "With U(n) = T(n)/2ⁿ: U(n) = U(n−1) + n = U(0) + n(n+1)/2 = Θ(n²).", "T(n) = 2ⁿ·U(n) = Θ(n² 2ⁿ)."] },
  { paper: "2024-cs2", n: 15, marks: 1, topic: "algo-rec", type: "mcq",
    q: "T(0) = 1, T(1) = 2, T(n) = 5T(n−1) − 6T(n−2) for n ≥ 2. Which is TRUE?",
    opts: ["T(n) = Θ(2ⁿ)", "T(n) = Θ(n 2ⁿ)", "T(n) = Θ(3ⁿ)", "T(n) = Θ(n 3ⁿ)"], ans: 0,
    steps: ["Characteristic equation x² − 5x + 6 = 0: roots 2 and 3. T(n) = A·2ⁿ + B·3ⁿ.", "T(0) = A + B = 1; T(1) = 2A + 3B = 2 → B = 0, A = 1.", "So T(n) = 2ⁿ exactly: the 3ⁿ term vanishes. Θ(2ⁿ), not Θ(3ⁿ)."] },
  { paper: "2023", n: 15, marks: 1, topic: "algo-rec", type: "mcq",
    q: "The Lucas sequence: Lₙ = Lₙ₋₁ + Lₙ₋₂ for n ≥ 3, L₁ = 1, L₂ = 3. Which is TRUE?",
    opts: ["Lₙ = ((1+√5)/2)ⁿ + ((1−√5)/2)ⁿ", "Lₙ = ((1+√5)/2)ⁿ − ((1−√5)/3)ⁿ", "Lₙ = ((1+√5)/2)ⁿ + ((1−√5)/3)ⁿ", "Lₙ = ((1+√5)/2)ⁿ − ((1−√5)/2)ⁿ"], ans: 0,
    steps: ["Roots of x² = x + 1 are φ = (1+√5)/2 and ψ = (1−√5)/2, so Lₙ = Aφⁿ + Bψⁿ. Options with (1−√5)/3 are not roots and are out.", "Check A: L₁ = φ + ψ = 1 ✓; L₂ = φ² + ψ² = (φ + ψ)² − 2φψ = 1 + 2 = 3 ✓.", "D gives L₁ = φ − ψ = √5 ✗ (that is √5 × Fibonacci)."] },
  { paper: "2022", n: 51, marks: 2, topic: "algo-rec", type: "msq",
    q: "f(1) = 1; f(2n) = 2f(n) − 1 and f(2n+1) = 2f(n) + 1 for n ≥ 1. Which are TRUE?",
    opts: ["f(2ⁿ − 1) = 2ⁿ − 1", "f(2ⁿ) = 1", "f(5·2ⁿ) = 2ⁿ⁺¹ + 1", "f(2ⁿ + 1) = 2ⁿ + 1"], ans: [0, 1, 2],
    steps: ["Small values: f(1) = 1, f(2) = 1, f(3) = 3, f(4) = 1, f(5) = 3, f(6) = 5, f(7) = 7.", "A: 2ⁿ − 1 is all ones in binary; each step does 2f + 1, so f stays equal to the number: true.", "B: powers of two apply 2f − 1 to 1 repeatedly: stays 1. True.", "C: f(5) = 3 = 2¹ + 1; each extra factor 2 maps x → 2x − 1, and 2(2ⁿ⁺¹ + 1) − 1 = 2ⁿ⁺² + 1. True by induction.", "D: f(5) = 3 but 2² + 1 = 5. False."] },

  /* ---------- Searching and hashing ---------- */
  { paper: "2025-cs2", n: 41, marks: 2, topic: "algo-search", type: "mcq",
    q: "An array A of n distinct elements is bitonic if for some i, A[1..i] is non-decreasing and A[i+1..n] is non-increasing. The best asymptotic bound on the worst-case number of comparisons to search for an element in a bitonic array is:",
    opts: ["Θ(n)", "Θ(1)", "Θ(log² n)", "Θ(log n)"], ans: 3,
    steps: ["Find the peak by binary search: compare A[mid] with A[mid + 1] and move towards the larger: Θ(log n).", "Binary-search the increasing part and the decreasing part: Θ(log n) each.", "Total Θ(log n); and Ω(log n) is needed even for a sorted array."] },
  { paper: "2025-cs2", n: 20, marks: 1, topic: "algo-search", type: "mcq",
    q: "For an unordered list of N distinct integers, what is the minimum number of element comparisons needed to find an integer in the list that is NOT the largest?",
    opts: ["1", "N − 1", "N", "2N − 1"], ans: 0,
    steps: ["Compare any two elements; the smaller one cannot be the largest of the list.", "One comparison suffices (finding the largest itself would need N − 1)."] },
  { paper: "2022", n: 16, marks: 1, topic: "algo-search", type: "mcq",
    q: "We have n keys, m hash table slots, and two simple uniform hash functions h₁ and h₂; h₁ is used for odd keys and h₂ for even keys. What is the expected number of keys in a slot?",
    opts: ["m/n", "n/m", "2n/m", "n/(2m)"], ans: 1,
    steps: ["Whichever function a key uses, it lands in each slot with probability 1/m.", "By linearity of expectation, a slot receives n × 1/m = n/m keys on average."] },
  { paper: "2023", n: 20, marks: 1, topic: "algo-search", type: "mcq",
    q: "An algorithm must store keys generated by a malicious adversary who tries to maximise collisions, with k keys, m slots and k &gt; m. Which is the best hashing strategy to counteract the adversary?",
    opts: ["Division method, h(k) = k mod m", "Multiplication method, h(k) = ⌊m(kA − ⌊kA⌋)⌋ with a carefully chosen A", "Universal hashing method", "If k is prime use division, otherwise multiplication"], ans: 2,
    steps: ["Any fixed hash function has inputs that all collide, and an adversary who knows it can choose them.", "Universal hashing picks the function at random at run time from a family where any two keys collide with probability ≤ 1/m, so no fixed input is bad in expectation."] },
  { paper: "2025-cs1", n: 65, marks: 2, topic: "algo-search", type: "nat",
    q: "Double hashing with h₁(k) = k mod 11 and h₂(k) = 1 + (k mod 7); table size m = 11; the i-th probe is (h₁(k) + i·h₂(k)) mod m. Keys 63, 50, 25, 79, 67, 24 are inserted in that order. The slot where 24 is stored is ______.",
    ans: 10, range: [10, 11],
    steps: ["63 → 8, 50 → 6, 25 → 3, 79 → 2, 67 → 1 (no collisions).", "24: h₁ = 2 (taken by 79). h₂ = 1 + (24 mod 7) = 4.", "i = 1: 2 + 4 = 6 (taken by 50). i = 2: 2 + 8 = 10: free.", "Slot 10. (The official key accepts 10 to 11.) Load these keys into the hash simulator with double hashing to see each probe."] },

  /* ---------- Sorting ---------- */
  { paper: "2025-cs1", n: 33, marks: 1, topic: "algo-sort", type: "nat",
    q: `<pre><code>fun(int A[0..n-1]) {
  for i = 0 to n-2
    for j = 0 to n-i-2
      if (A[j] &gt; A[j+1]) swap A[j] and A[j+1]
}</code></pre>A[0..29] holds 30 distinct integers in descending order. How many swaps does fun(A) perform?`,
    ans: 435,
    steps: ["This is bubble sort; every swap of adjacent elements removes exactly one inversion.", "In descending order every pair is an inversion: C(30, 2) = 30 × 29 / 2 = 435."] },

  /* ---------- Dynamic programming ---------- */
  { paper: "2024-cs2", n: 35, marks: 1, topic: "algo-dp", type: "nat",
    q: "The distance of an integer array is the minimum number of elements that must be replaced with other integers so that the array becomes sorted in non-decreasing order. The distance of [2, 5, 3, 1, 4, 2, 6] is ______.",
    ans: 3,
    steps: ["Elements you keep must already be in non-decreasing order, so keep a longest non-decreasing subsequence and replace the rest.", "Longest non-decreasing subsequence: 2, 3, 4, 6 (length 4).", "Distance = 7 − 4 = 3 (e.g. 2, 2, 3, 3, 4, 4, 6 after replacing 5, 1 and the second 2). The DP tool's \"Longest non-decreasing\" tab computes it."] },

  /* ---------- Graph traversals ---------- */
  { paper: "2025-cs2", n: 29, marks: 1, topic: "algo-graph", type: "msq",
    q: "Which statements about BFS and DFS on an undirected simple graph G are TRUE?",
    opts: ["A DFS tree of G is a shortest path tree of G.", "Every non-tree edge of G with respect to a DFS tree is a forward/back edge.", "If (u, v) is a non-tree edge with respect to a BFS tree, the distances from the source to u and v in the BFS tree are within ±1 of each other.", "Both BFS and DFS can be used to find the connected components of G."], ans: [1, 2, 3],
    steps: ["A is false: DFS may reach a neighbour of the source by a long detour.", "B is true: in undirected DFS every non-tree edge joins an ancestor and a descendant (no cross edges).", "C is true: if levels differed by 2 or more, the deeper vertex would have been discovered earlier through that edge.", "D is true: each run from an unvisited vertex finds one component."] },
  { paper: "2025-cs1", n: 43, marks: 2, topic: "algo-graph", type: "mcq",
    q: "G is an undirected, unweighted graph with 100 vertices whose largest shortest-path distance between two vertices is 30. T is any breadth-first-search tree of G. Which is correct for every such G?",
    opts: ["The height of T is exactly 15.", "The height of T is exactly 30.", "The height of T is at least 15.", "The height of T is at least 30."], ans: 2,
    steps: ["Let u, v be at distance 30 and r be the BFS root. The height of T is the largest distance from r, at least max(d(r, u), d(r, v)).", "d(u, v) ≤ d(u, r) + d(r, v), so one of them is ≥ 15.", "It need not be 30 (r can be in the middle) and need not be exactly 15 (r can be at an end, giving 30)."] },
  { paper: "2023", n: 56, marks: 2, topic: "algo-graph", type: "nat",
    q: "U = {1, 2, 3}. G has the 8 subsets of U as vertices; A and B are adjacent iff A ≠ B and one is a proper subset of the other. 𝓑(A) is the set of all orderings in which BFS starting at A can visit the vertices. |𝓑(∅)| = ______.",
    ans: 5040,
    steps: ["∅ is a proper subset of every other subset, so it is adjacent to all 7 other vertices.", "BFS from ∅ discovers all 7 in its first step, in whatever order their neighbours are listed: any of 7! orders.", "Nothing is left to discover afterwards, so 7! = 5,040 orderings."] },
  { paper: "2025-cs2", n: 59, marks: 2, topic: "algo-graph", type: "nat",
    q: "someAlgo(G): (1) BFS from any vertex v; let u be a vertex at maximum distance from v. (2) BFS from u; let z be a vertex at maximum distance from u. (3) Output the distance between u and z. Output for the tree in the figure? (With our labels, its edges are a–b, b–c, c–p, c–e, c–d, e–q, e–r, d–s, d–t, d–f, f–u, f–g, g–v. Open \"Original question\" for the drawing.)",
    ans: 6,
    steps: ["Two BFS runs from any vertex find a tree's diameter: the longest path between two vertices.", "Longest path: a–b–c–d–f–g–v (6 edges); q–e–c–d–f–g–v is also 6.", "Output 6. Paste the edge list into the traversal simulator and check the farthest distance from a, then from v."] },

  /* ---------- MST ---------- */
  { paper: "2025-cs1", n: 64, marks: 2, topic: "algo-mst", type: "nat",
    q: "In the graph of the figure the edges are A–B 7, A–D 6, D–C 8, B–C x, A–C 3 and B–D 1. The maximum value of x such that edge B–C is included in every minimum spanning tree is ______ (integer). (Open \"Original question\" for the figure.)",
    ans: 5,
    steps: ["Kruskal takes B–D 1 and A–C 3 first, giving components {B, D} and {A, C}.", "One more edge must join them: B–C (x), A–D (6), A–B (7) or D–C (8).", "B–C is in every MST iff it is strictly the lightest of these: x &lt; 6. At x = 6 it ties with A–D and some MST omits it.", "Largest integer: 5."] },
  { paper: "2025-cs2", n: 37, marks: 2, topic: "algo-mst", type: "mcq",
    q: "G is an edge-weighted undirected graph with positive weights. A positive constant α is added to every edge weight. Which is TRUE about minimum spanning trees (MSTs) and shortest paths (SPs) before and after the update?",
    opts: ["Every MST remains an MST, and every SP remains an SP.", "MSTs need not remain MSTs, and every SP remains an SP.", "Every MST remains an MST, and SPs need not remain SPs.", "MSTs need not remain MSTs, and SPs need not remain SPs."], ans: 2,
    steps: ["Every spanning tree has V − 1 edges, so every tree's weight grows by the same (V − 1)α: the cheapest stays cheapest.", "A path with k edges grows by kα, so paths with more edges are penalised more. Example: 2 + 2 = 4 beats 5; after adding 2, it is 8 vs 7."] },
].map((x) => ({ ...x, subject: "algo" })));
