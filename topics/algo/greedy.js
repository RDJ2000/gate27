TOPICS.push({
  id: "algo-greedy", subject: "algo",
  name: "Greedy algorithms",
  short: "Greedy",
  color: "blue",
  what: "Build a solution by always taking the choice that looks best right now: when that is provably optimal, how to prove it, and the classic cases (activity selection, fractional knapsack, Huffman codes, job sequencing, optimal merge).",

  idea: `<div class="two"><div class="idea">
    <p>To fit the most meetings into one room, keep picking the meeting that <b>ends earliest</b> among those that still fit. It never looks ahead, never undoes a choice, and yet it is optimal: finishing early can only leave more room for the rest.</p>
    <p>That is a <b>greedy algorithm</b>: make the locally best choice, commit to it, repeat on what is left. It is fast and simple, but only correct for problems with the right structure. For many problems (0/1 knapsack, odd coin systems) the locally best choice leads to a worse total, and you need dynamic programming.</p>
  </div><div>
    <div class="f">greedy works when:
1. greedy-choice property: some optimal solution
   starts with the greedy choice
2. optimal substructure: the rest is an optimal
   solution of the remaining subproblem</div>
  </div></div>`,

  deep: [
    { name: "When greedy is correct",
      what: "A greedy algorithm is correct when the problem has the <b>greedy-choice property</b> (a globally optimal solution can be reached by a locally optimal first choice) and <b>optimal substructure</b> (after that choice, an optimal solution of the remainder completes an optimal solution).",
      why: "Without both, committing early can rule out the optimum.",
      how: "The usual proof is an <b>exchange argument</b>: take any optimal solution; if it does not use the greedy choice, swap one of its elements for the greedy choice and show the result is no worse. Repeat.",
      when: "If you cannot find an exchange argument, try small counterexamples: greedy failing on any instance means it is wrong. Problems with matroid structure (e.g. spanning trees) are always greedy-solvable." },
    { name: "Activity selection",
      what: "Given intervals [start, finish), choose the largest set of non-overlapping ones.",
      why: "The cleanest example of a correct greedy rule, and of how the <em>choice of criterion</em> matters.",
      how: "Sort by finish time; take the first; then repeatedly take the next activity whose start ≥ the last chosen finish. Θ(n log n) for the sort, Θ(n) for the scan.",
      when: "Earliest finish works. Earliest start, shortest duration and fewest conflicts all fail on some inputs. With weights (maximise total value), greedy fails: use DP." },
    { name: "Fractional vs 0/1 knapsack",
      what: "Fill a bag of capacity W with items of weight wᵢ and value vᵢ to maximise value. <b>Fractional</b>: you may take part of an item. <b>0/1</b>: each item is taken whole or not at all.",
      why: "It is the textbook case of the same-looking problem being greedy-solvable in one version and not the other.",
      how: "Fractional: sort by value/weight ratio, take items fully in that order, and a fraction of the first one that does not fit. Θ(n log n).",
      when: "For 0/1 the ratio rule fails: capacity 50, items (10, 60), (20, 100), (30, 120): greedy takes the first two (160) but the optimum is the last two (220). 0/1 knapsack needs DP.",
      f: "fractional: sort by vᵢ / wᵢ descending, fill greedily" },
    { name: "Huffman coding",
      what: "An optimal prefix-free binary code for symbols with given frequencies: frequent symbols get short codes.",
      why: "Minimises the total encoded length Σ fᵢ·|codeᵢ|; it is the basis of real compressors.",
      how: `<ol><li>Put every symbol in a min-priority queue by frequency.</li><li>Repeatedly remove the two smallest, make them children of a new node whose frequency is their sum, insert it.</li><li>After n − 1 merges one tree remains; left edges = 0, right edges = 1; a symbol's code is its root-to-leaf path.</li></ol>`,
      when: "Total bits = Σ fᵢ × depthᵢ = sum of all merge (internal node) values. Ties can give different trees and codes, but always the same optimal total. Codes are prefix-free, so decoding is unambiguous.",
      f: "total bits = Σ fᵢ · lengthᵢ = Σ (internal node weights)\naverage length = total / Σ fᵢ" },
    { name: "Optimal merge pattern",
      what: "Merge n sorted files into one, two at a time, minimising the total number of record moves.",
      why: "Same structure as Huffman: each file's records are moved once per merge level they take part in.",
      how: "Always merge the two smallest files; the cost of a merge is the sum of the two sizes. Total cost = sum of all merge costs.",
      when: "Sizes 20, 30, 10, 5, 30: merges 5+10 = 15, 15+20 = 35, 30+30 = 60, 35+60 = 95; total 205." },
    { name: "Job sequencing with deadlines",
      what: "Unit-time jobs with deadlines and profits; at most one job per time slot; maximise the profit of jobs finished by their deadlines.",
      why: "Another exchange-argument greedy that appears in exams.",
      how: "Sort jobs by profit descending; for each, place it in the latest free slot ≤ its deadline; skip if none. Θ(n²) simply, Θ(n log n) with union–find.",
      when: "Placing a job as late as possible keeps earlier slots free for jobs with tighter deadlines." },
    { name: "When greedy fails: coin change",
      what: "Making change with the fewest coins.",
      why: "A warning example: greedy (largest coin first) is optimal for canonical systems like 1, 5, 10, 25 but not in general.",
      how: "Coins 1, 3, 4 and amount 6: greedy gives 4 + 1 + 1 (3 coins), but 3 + 3 uses 2.",
      when: "For arbitrary denominations use DP (minimum coins for every amount up to the target)." },
    { name: "Greedy graph algorithms",
      what: "Prim's and Kruskal's MST algorithms and Dijkstra's shortest paths are greedy.",
      why: "They are the most important greedy algorithms in GATE, covered in their own chapters.",
      how: "Kruskal: take the lightest edge that does not form a cycle. Prim: grow one tree by its lightest outgoing edge. Dijkstra: finalise the closest unvisited vertex. Each is justified by an exchange argument (the cut property, or non-negative weights).",
      when: "Dijkstra's greedy step fails with negative edge weights; MST greedy works for any weights." },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Huffman codes</h3>
      <div class="row"><label for="hf-f">Symbol:frequency</label><input id="hf-f" value="a:45, b:13, c:12, d:16, e:9, f:5" style="flex:1 1 18em"></div>
      <div class="stats" id="hf-st"></div>
      <div class="scroll"><table><thead><tr><th>Symbol</th><th>Frequency</th><th>Code</th><th>Bits</th></tr></thead><tbody id="hf-rows"></tbody></table></div>
      <p class="small" id="hf-merges"></p>
      <h3>Activity selection (earliest finish first)</h3>
      <div class="row"><label for="ac-l">Name:start-finish</label><input id="ac-l" value="A:1-3, B:2-5, C:4-7, D:1-8, E:5-9, F:8-10, G:9-11, H:11-14, I:13-16" style="flex:1 1 20em"></div>
      <div id="ac-out" style="margin-top:10px"></div>
      <h3>Fractional knapsack</h3>
      <div class="row"><label for="fk-i">Name:weight:value</label><input id="fk-i" value="1:10:60, 2:20:100, 3:30:120" style="flex:1 1 16em"><label for="fk-w">Capacity</label><input id="fk-w" type="number" value="50"></div>
      <div class="stats" id="fk-out"></div>
      <p class="mute small">Sample data. Huffman ties are broken by creation order, so codes may differ from other tie-breaks with the same total.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const hf = () => {
        const f = g("#hf-f").value.split(",").map((p) => p.split(":").map((x) => x.trim())).filter((p) => p[0] && +p[1] > 0).map((p) => [p[0], +p[1]]).slice(0, 20);
        if (f.length < 2) return;
        const r = ALGO.huffman(f), sum = f.reduce((s, x) => s + x[1], 0), fixed = Math.ceil(Math.log2(f.length));
        g("#hf-st").innerHTML = `<div><span>Total bits</span><b class="big">${r.total}</b></div><div><span>Average bits / symbol</span><b class="big">${+r.avg.toFixed(3)}</b></div><div><span>Fixed-length code</span><b class="big">${fixed * sum}</b><div class="small mute">${fixed} bits × ${sum}</div></div>`;
        g("#hf-rows").innerHTML = f.map(([s, n]) => `<tr><td><b>${s}</b></td><td>${n}</td><td class="mono">${r.codes[s]}</td><td>${n * r.codes[s].length}</td></tr>`).join("");
        g("#hf-merges").innerHTML = "<b>Merges:</b> " + r.merges.map((m) => `${m[0]} + ${m[1]} = ${m[2]}`).join(", ") + ` (sum of merges = ${r.merges.reduce((s, m) => s + m[2], 0)})`;
      };
      const ac = () => {
        const L = g("#ac-l").value.split(",").map((p) => p.match(/^\s*(\w+)\s*:\s*(\d+)\s*-\s*(\d+)/)).filter(Boolean).map((m) => [m[1], +m[2], +m[3]]).slice(0, 20);
        if (!L.length) return;
        const r = ALGO.activities(L), mx = Math.max(...L.map((x) => x[2])), picked = new Set(r.pick.map((x) => x[0]));
        g("#ac-out").innerHTML = r.sorted.map((a) => `<div class="row" style="flex-wrap:nowrap;margin:3px 0"><b style="width:2.5em;flex:none">${a[0]}</b><div style="flex:1;position:relative;height:22px;background:var(--bg);border-radius:4px"><div style="position:absolute;left:${(a[1] / mx) * 100}%;width:${((a[2] - a[1]) / mx) * 100}%;top:0;bottom:0;border-radius:4px;background:${picked.has(a[0]) ? "var(--c)" : "var(--rule)"}"></div></div><span class="small" style="width:4.5em;flex:none;text-align:right">${a[1]}–${a[2]}</span></div>`).join("") + `<p><b>${r.pick.length} chosen:</b> ${r.pick.map((x) => x[0]).join(", ")}</p>`;
      };
      const fk = () => {
        const it = g("#fk-i").value.split(",").map((p) => p.split(":").map((x) => x.trim())).filter((p) => p.length === 3 && +p[1] > 0).map((p) => [p[0], +p[1], +p[2]]);
        const W = +g("#fk-w").value; if (!it.length) return;
        const r = ALGO.fracKnap(it, W), z = it.length <= 15 ? ALGO.knap01(it.map((x) => x[1]), it.map((x) => x[2]), Math.max(0, Math.floor(W))) : null;
        g("#fk-out").innerHTML = `<div><span>Fractional optimum</span><b class="big">${+r.val.toFixed(2)}</b><div class="small mute">${r.take.map(([n, t]) => `${n}×${+t.toFixed(3)}`).join(", ")}</div></div>${z ? `<div><span>0/1 optimum (DP)</span><b class="big">${z.best}</b><div class="small mute">items ${z.take.map((i) => it[i][0]).join(", ")}</div></div>` : ""}`;
      };
      g("#hf-f").addEventListener("input", hf); g("#ac-l").addEventListener("input", ac);
      root.querySelectorAll("#fk-i,#fk-w").forEach((el) => el.addEventListener("input", fk));
      hf(); ac(); fk();
    },
  },

  examples: [
    { title: "Building a Huffman code", q: "Frequencies a 45, b 13, c 12, d 16, e 9, f 5 (per 100 characters). Build the code and the total length.",
      steps: ["Merge the two smallest: f 5 + e 9 = 14. Then c 12 + b 13 = 25. Then 14 + d 16 = 30. Then 25 + 30 = 55. Finally a 45 + 55 = 100.", "Depths: a 1; b, c, d 3; e, f 4.", "Total = 45·1 + (13 + 12 + 16)·3 + (9 + 5)·4 = 45 + 123 + 56 = 224 bits (also 14 + 25 + 30 + 55 + 100)."], ans: "224 bits, 2.24 bits per character versus 3 for a fixed-length code. This is the Huffman tool's default." },
    { title: "Greedy works fractionally, not 0/1", q: "Capacity 50; items (weight, value): (10, 60), (20, 100), (30, 120). Best fractional and best 0/1 value?",
      steps: ["Ratios 6, 5, 4: take item 1 and item 2 fully (weight 30, value 160), then 20/30 of item 3 (value 80): 240.", "0/1 by greedy ratio: items 1 and 2 = 160, item 3 does not fit.", "0/1 optimum: items 2 and 3 = 220."], ans: "240 fractional; 0/1 optimum 220, which greedy misses." },
    { title: "Activity selection", q: "Activities A 1–3, B 2–5, C 4–7, D 1–8, E 5–9, F 8–10, G 9–11, H 11–14, I 13–16. Maximum non-overlapping set?",
      steps: ["Sorted by finish: A 3, B 5, C 7, D 8, E 9, F 10, G 11, H 14, I 16.", "Take A (ends 3). B starts 2: skip. C starts 4 ≥ 3: take (ends 7). D, E: skip. F starts 8: take (ends 10). G starts 9: skip. H starts 11: take (ends 14). I starts 13: skip."], ans: "4 activities: A, C, F, H." },
  ],

  traps: [
    ["Sort by finish, not start or length", "Only earliest-finish is always optimal for activity selection."],
    ["0/1 knapsack is not greedy", "Use DP; the ratio rule is only for the fractional version."],
    ["Huffman total = sum of merges", "A quick way to get total bits without drawing the tree."],
    ["Huffman ties", "Different tie-breaks give different codes, never a different total."],
    ["Coin change", "Greedy is optimal only for canonical coin systems."],
    ["Dijkstra needs non-negative weights", "Its greedy step is unsafe with negative edges."],
  ],

  quiz: [
    { type: "nat", q: "Huffman coding for frequencies A 10, B 15, C 30, D 16, E 29. Total number of bits to encode the 100 symbols?", ans: 225, why: "Merges: 10+15 = 25, 16+25 = 41, 29+30 = 59, 41+59 = 100; sum of merges 25 + 41 + 59 + 100 = 225." },
    { type: "mcq", q: "The greedy criterion for fractional knapsack is:", opts: ["Highest value first", "Lowest weight first", "Highest value-to-weight ratio first", "Any order"], ans: 2, why: "Each unit of capacity should carry as much value as possible." },
    { type: "nat", q: "Optimal merge of sorted files of sizes 20, 30, 10, 5, 30: total record moves?", ans: 205, why: "15 + 35 + 60 + 95." },
    { type: "mcq", q: "For which problem does the obvious greedy strategy fail?", opts: ["Fractional knapsack", "Activity selection by earliest finish", "0/1 knapsack", "Huffman coding"], ans: 2, why: "Counterexample above (160 vs 220)." },
    { type: "mcq", q: "Huffman codes are guaranteed to be:", opts: ["Fixed length", "Prefix-free", "Sorted by symbol", "Equal for equal frequencies"], ans: 1, why: "Every symbol is a leaf, so no code is a prefix of another." },
    { type: "nat", q: "Coins {1, 3, 4}. How many coins does the largest-coin-first greedy use to make 6?", ans: 3, why: "4 + 1 + 1, although 3 + 3 uses only 2." },
  ],
});
