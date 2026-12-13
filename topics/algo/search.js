TOPICS.push({
  id: "algo-search", subject: "algo",
  name: "Searching and hashing",
  short: "Search and hash",
  color: "amber",
  what: "Linear and binary search and their variants, lower bounds on comparisons, and hashing: hash functions, load factor, chaining and open addressing with linear, quadratic and double probing.",

  idea: `<div class="two"><div class="idea">
    <p>Finding a name in a shuffled pile means checking every card (<b>linear search</b>). In a sorted phone book you open the middle, see which half the name is in, and throw the other half away (<b>binary search</b>): a million names take about 20 looks.</p>
    <p><b>Hashing</b> goes further: compute a number from the key that says which drawer it lives in, and look only there. With enough drawers and a good spread, a search takes a constant number of steps on average. The catch is <b>collisions</b>: two keys can want the same drawer, and the whole art is handling that well.</p>
  </div><div>
    <div class="f">binary search: ⌊log₂ n⌋ + 1 comparisons worst case
load factor α = n / m (keys per slot)
chaining: expected 1 + α probes
open addressing, unsuccessful: ≤ 1 / (1 − α)</div>
  </div></div>`,

  deep: [
    { name: "Linear search",
      what: "Check elements one by one until the key is found or the list ends.",
      why: "It is the only option for unsorted data without extra structure, and the fastest in practice for very small lists.",
      how: "Worst case n comparisons (absent or last), best case 1, average about n/2 for a present key equally likely anywhere.",
      when: "Use it when data is unsorted and searched rarely; sorting first (n log n) only pays off if you will search many times." },
    { name: "Binary search",
      what: "On a sorted array, compare the key with the middle element and continue in the half that can contain it.",
      why: "Each comparison halves the candidates, so search takes Θ(log n) instead of Θ(n).",
      how: `<pre><code>lo = 0; hi = n − 1
while lo ≤ hi:
    mid = ⌊(lo + hi) / 2⌋
    if A[mid] == key: return mid
    if A[mid] &lt; key: lo = mid + 1 else: hi = mid − 1</code></pre><p>Invariant: if the key is present, it lies in A[lo..hi].</p>`,
      when: "Needs random access and sorted data (not a linked list). Worst case ⌊log₂ n⌋ + 1 comparisons. Off-by-one errors in lo/hi updates are the usual bug: always move past mid." },
    { name: "Binary search variants",
      what: "Using the halving idea on any monotone question, not just \"is key at mid\".",
      why: "Many GATE problems hide a binary search: first occurrence, insertion point, peak of a mountain/bitonic array, rotated sorted arrays, smallest feasible answer.",
      how: `<ul><li><b>First occurrence</b>: on a match, record it and continue left.</li><li><b>Peak of a bitonic array</b>: if A[mid] &lt; A[mid + 1] the peak is to the right, else at mid or to the left. Θ(log n).</li><li><b>Search in a bitonic array</b>: find the peak (log n), then binary-search the increasing part and the decreasing part (log n each): Θ(log n) total.</li></ul>`,
      when: "Any time the answer space can be split by a yes/no test that is false then true (or vice versa), binary search applies.",
      gate: ["2025-cs2-q41"] },
    { name: "Lower bounds on comparisons",
      what: "The minimum number of comparisons any comparison-based algorithm needs in the worst case.",
      why: "They tell you when to stop looking for a faster algorithm.",
      how: `<ul><li>Searching a sorted array: a decision tree with ≥ n + 1 outcomes has height ≥ log₂(n + 1) → Ω(log n).</li><li>Maximum (or minimum): n − 1 (every non-maximum must lose once).</li><li>Both max and min: ⌈3n/2⌉ − 2 (compare in pairs: winner to the max race, loser to the min race).</li><li>Second largest: n + ⌈log₂ n⌉ − 2 (tournament).</li><li>An element that is <em>not</em> the largest: 1 comparison (the loser of any comparison).</li></ul>`,
      when: "Read the exact goal: tiny wording changes (\"largest\" vs \"not largest\") change the answer from n − 1 to 1.",
      f: "max: n − 1     max and min: ⌈3n/2⌉ − 2     second max: n + ⌈log₂ n⌉ − 2",
      gate: ["2025-cs2-q20"] },
    { name: "Hashing: the idea and the load factor",
      what: "Store n keys in a table of m slots; a <b>hash function</b> h maps each key to a slot index. The <b>load factor</b> α = n / m.",
      why: "Direct addressing (one slot per possible key) is impossible for large key universes; hashing gives expected O(1) operations with memory proportional to n.",
      how: "Under <b>simple uniform hashing</b> every key is equally likely to go to any slot, independently. Then the expected number of keys in any slot is n/m = α, whatever mix of (uniform) hash functions is used for different keys.",
      when: "Performance depends on α: keep it bounded (grow and rehash the table when α passes a threshold). Worst case is still Θ(n) if all keys collide.",
      gate: ["2022-q16"] },
    { name: "Choosing a hash function",
      what: "<b>Division</b>: h(k) = k mod m. <b>Multiplication</b>: h(k) = ⌊m · frac(kA)⌋ for a constant 0 &lt; A &lt; 1. <b>Universal hashing</b>: pick h at random from a family where any two keys collide with probability ≤ 1/m.",
      why: "A fixed function can be defeated: an adversary who knows h can choose keys that all collide. Randomising the choice of h (universal hashing) guarantees good expected behaviour for every input.",
      how: "For division, choose m prime and not close to a power of 2 (otherwise h only looks at the low bits of k). For multiplication, m can be a power of 2; A ≈ (√5 − 1)/2 works well.",
      when: "Against a malicious adversary, use universal hashing; division vs multiplication only changes which inputs are bad, not whether bad inputs exist.",
      gate: ["2023-q20"] },
    { name: "Chaining",
      what: "Each slot holds a linked list of all keys hashing to it.",
      why: "Simple, never \"fills up\", and deletion is easy.",
      how: "Insert at the head of the list: O(1). Search walks one list: expected Θ(1 + α) for both successful and unsuccessful search under simple uniform hashing.",
      when: "Works with α &gt; 1. Costs extra memory for pointers and has poorer cache behaviour than open addressing." },
    { name: "Open addressing: linear, quadratic and double hashing",
      what: "All keys live in the table itself; on a collision, follow a <b>probe sequence</b> h(k, 0), h(k, 1), … until an empty slot.",
      why: "No pointers, better cache locality; but the table can fill and probe sequences can interfere.",
      how: `<ul><li><b>Linear</b>: (h(k) + i) mod m. Suffers <b>primary clustering</b>: long runs of occupied slots that grow.</li><li><b>Quadratic</b>: (h(k) + c₁i + c₂i²) mod m. Avoids primary clustering but keys with the same h(k) share a sequence (<b>secondary clustering</b>); may not reach every slot.</li><li><b>Double hashing</b>: (h₁(k) + i·h₂(k)) mod m. Different keys get different step sizes; h₂(k) must be non-zero and coprime with m (m prime makes that easy).</li></ul>`,
      when: "Needs α &lt; 1. Expected probes for an unsuccessful search ≤ 1/(1 − α) under uniform hashing. Deletion must leave a \"deleted\" marker, or later searches stop too early.",
      f: "linear (h + i) mod m     quadratic (h + c₁i + c₂i²) mod m     double (h₁ + i·h₂) mod m",
      gate: ["2025-cs1-q65"] },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Binary search trace</h3>
      <div class="row"><label for="bs-a">Sorted array</label><input id="bs-a" value="3, 8, 12, 17, 21, 26, 30, 34, 41, 47, 52, 60, 68, 75, 83" style="flex:1 1 18em"><label for="bs-k">Key</label><input id="bs-k" type="number" value="47"></div>
      <div id="bs-out" class="scroll" style="margin-top:10px"></div>
      <h3>Hash table</h3>
      <div class="row"><label for="ht-k">Keys (in order)</label><input id="ht-k" value="18, 41, 22, 44, 59, 32, 31, 73" style="flex:1 1 16em"><label for="ht-m">m</label><input id="ht-m" type="number" min="2" max="50" value="13"></div>
      <div class="row" style="margin-top:8px"><label for="ht-x">Method</label><select id="ht-x"><option value="linear">Linear probing</option><option value="quadratic">Quadratic (h + i²)</option><option value="double">Double hashing</option><option value="chain">Chaining</option></select><span id="ht-h2w" class="row"><label for="ht-h2">h₂(k) = 1 + (k mod</label><input id="ht-h2" type="number" min="2" value="7"><span>)</span></span></div>
      <div class="frames" id="ht-tab" style="margin-top:12px"></div>
      <div class="scroll"><table><thead><tr><th>Key</th><th>h(k) = k mod m</th><th>Probe sequence</th><th>Stored at</th></tr></thead><tbody id="ht-log"></tbody></table></div>
      <p class="mute small">Sample keys. Probes are listed in order; the last one is where the key landed.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const nums = (s) => s.split(/[\s,]+/).filter(Boolean).map(Number).filter(Number.isFinite);
      const bs = () => {
        const a = nums(g("#bs-a").value).sort((x, y) => x - y), k = +g("#bs-k").value, r = ALGO.bsearch(a, k);
        g("#bs-out").innerHTML = r.steps.map((s, i) => `<div class="row" style="gap:3px;flex-wrap:nowrap;margin:4px 0"><span class="small mute" style="width:4em;flex:none">step ${i + 1}</span>${a.map((v, j) => `<span class="mono small" style="flex:none;min-width:2.4em;text-align:center;padding:4px 2px;border-radius:4px;${j === s.mid ? "background:var(--c);color:var(--on);font-weight:800" : j >= s.lo && j <= s.hi ? "background:var(--bg)" : "opacity:.3"}">${v}</span>`).join("")}<span class="small" style="flex:none;margin-left:8px">${s.v} ${s.c === "found" ? "= key ✓" : s.c === "go right" ? "&lt; key → right" : "&gt; key → left"}</span></div>`).join("") +
          `<p><b>${r.at >= 0 ? `Found at index ${r.at}` : "Not found"}</b> after ${r.steps.length} comparison${r.steps.length > 1 ? "s" : ""}. Worst case for n = ${a.length}: ${Math.floor(Math.log2(a.length)) + 1}.</p>`;
      };
      const ht = () => {
        const keys = nums(g("#ht-k").value).slice(0, 40), m = Math.min(50, Math.max(2, +g("#ht-m").value || 2)), x = g("#ht-x").value;
        g("#ht-h2w").style.display = x === "double" ? "" : "none";
        const r = ALGO.hashInsert(keys, m, x, +g("#ht-h2").value || 7);
        g("#ht-tab").innerHTML = Array.from({ length: m }, (_, i) => `<div class="col" style="width:46px"><div class="ref small">${i}</div><div class="cell" style="min-height:34px;height:auto;padding:2px">${x === "chain" ? r.chains[i].join("<br>") : r.table[i] ?? ""}</div></div>`).join("");
        g("#ht-log").innerHTML = r.log.map((l) => `<tr><td><b>${l.k}</b></td><td>${((l.k % m) + m) % m}${l.h2 ? ` <span class="mute small">(h₂ = ${l.h2})</span>` : ""}</td><td class="mono">${l.probes.join(" → ")}</td><td class="${l.slot < 0 ? "badline" : ""}">${l.slot < 0 ? "table full / unreachable" : l.slot}</td></tr>`).join("");
      };
      root.querySelectorAll("#bs-a,#bs-k").forEach((el) => el.addEventListener("input", bs));
      root.querySelectorAll("#ht-k,#ht-m,#ht-x,#ht-h2").forEach((el) => el.addEventListener("input", ht));
      bs(); ht();
    },
  },

  examples: [
    { title: "Linear probing, step by step", q: "Insert 18, 41, 22, 44, 59, 32, 31, 73 into a table of size 13 with h(k) = k mod 13 and linear probing. Where does 73 go?",
      steps: ["18 → 5, 41 → 2, 22 → 9.", "44 → 5 taken → 6. 59 → 7. 32 → 6, 7 taken → 8.", "31 → 5, 6, 7, 8, 9 taken → 10 (a cluster has formed from 5 to 10).", "73 → 8, 9, 10 taken → 11."], ans: "Slot 11, after 4 probes. This is the hash simulator's default; switch to double hashing to see the cluster disappear." },
    { title: "Double hashing", q: "m = 11, h₁(k) = k mod 11, h₂(k) = 1 + (k mod 7). Insert 14, 17, 25, 37, 34, 16, 26. Where do 25 and 26 land?",
      steps: ["14 → 3, 17 → 6.", "25: h₁ = 3 (taken), h₂ = 1 + 4 = 5 → 3 + 5 = 8.", "37 → 4, 34 → 1, 16 → 5.", "26: h₁ = 4 (taken), h₂ = 1 + 5 = 6 → 4 + 6 = 10."], ans: "25 at slot 8, 26 at slot 10." },
    { title: "Finding both minimum and maximum", q: "How many comparisons are needed in the worst case to find both the maximum and minimum of 100 numbers?",
      steps: ["Pair up the 100 numbers: 50 comparisons split them into 50 winners and 50 losers.", "Maximum among the winners: 49 comparisons. Minimum among the losers: 49.", "Total 50 + 49 + 49 = 148 = 3n/2 − 2."], ans: "148 (versus 198 for two separate scans)." },
  ],

  traps: [
    ["Binary search needs sorted random access", "It does not work on unsorted arrays or (efficiently) on linked lists."],
    ["Comparisons, not iterations", "Some questions count one 3-way comparison per step, others two 2-way comparisons. Read the model."],
    ["Load factor is n/m", "Expected keys per slot is α = n/m under uniform hashing, regardless of using different uniform functions for different keys."],
    ["h₂ must never be 0", "That is why double hashing uses 1 + (k mod m′)."],
    ["Deletion in open addressing", "Mark deleted slots; emptying them breaks later searches."],
    ["Universal hashing beats adversaries", "Any single fixed hash function has a bad input set; randomising the function removes it."],
  ],

  quiz: [
    { type: "nat", q: "Worst-case comparisons for binary search on 100 sorted elements (one comparison per probe)?", ans: 7, why: "⌊log₂ 100⌋ + 1 = 6 + 1." },
    { type: "mcq", q: "With chaining and simple uniform hashing, the expected length of a chain is:", opts: ["1", "α = n/m", "log n", "m/n"], ans: 1, why: "n keys spread uniformly over m slots." },
    { type: "mcq", q: "Primary clustering is a problem of:", opts: ["Chaining", "Linear probing", "Double hashing", "Universal hashing"], ans: 1, why: "Occupied runs grow because every key that lands in a run extends it." },
    { type: "nat", q: "Keys 18, 41, 22, 44, 59, 32, 31, 73 are inserted into a size-13 table with h(k) = k mod 13 and linear probing. At which slot is 31 stored?", ans: 10, why: "Slots 5–9 are already occupied by 18, 44, 59, 32, 22." },
    { type: "mcq", q: "In the division method h(k) = k mod m, m should preferably be:", opts: ["A power of 2", "A prime not close to a power of 2", "Even", "Equal to the number of keys"], ans: 1, why: "A power of 2 uses only the low bits of k." },
    { type: "nat", q: "Minimum number of comparisons that always suffices to find both the maximum and minimum of 10 elements?", ans: 13, why: "⌈3·10/2⌉ − 2 = 13." },
  ],
});
