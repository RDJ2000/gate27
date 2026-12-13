TOPICS.push({
  id: "coa-cache", subject: "coa",
  name: "Cache memory",
  short: "Cache",
  color: "blue",
  what: "How a cache decides where a block may live (direct, set-associative, fully associative), how an address splits into tag, index and offset, what happens on writes, and why misses happen.",

  idea: `<div class="two"><div class="idea">
    <p>Main memory is a huge warehouse of numbered boxes (<b>blocks</b>). The cache is a small shelf with a fixed number of slots (<b>lines</b>). Each slot holds one block plus a label (<b>tag</b>) saying which block it is.</p>
    <p>The design question is <b>where a block is allowed to go</b>. If each block has exactly one possible slot (<b>direct mapped</b>), finding it is instant but two busy blocks that share a slot keep kicking each other out. If any block can go anywhere (<b>fully associative</b>), there is no such clash, but you must check every slot. <b>Set-associative</b> is the middle: each block may go in any of k slots of one set.</p>
  </div><div>
    <div class="f">address = | tag | index | offset |
offset bits = log2(block size)
index bits  = log2(number of sets)
tag bits    = address bits − index − offset</div>
    <div class="analogy">Direct mapped = 1-way set associative. Fully associative = one set containing every line.</div>
  </div></div>`,

  deep: [
    { name: "Blocks, lines, tags and valid bits",
      what: "Memory is divided into <b>blocks</b> of B bytes; the cache has <b>lines</b>, each holding one block plus a <b>tag</b> (which block it is), a <b>valid</b> bit, and for write-back caches a <b>dirty</b> bit.",
      why: "Moving whole blocks exploits spatial locality; the tag is needed because many memory blocks share each line.",
      how: "Block number = byte address div B; offset within block = address mod B. On an access, find the candidate line(s), compare tags, and check valid: match + valid = <b>hit</b>, otherwise <b>miss</b> (fetch the block from the next level).",
      when: "\"Lines\" and \"blocks\" are often used interchangeably in questions; the cache size counts data only, not tags, unless the question says otherwise." },
    { name: "Direct mapping",
      what: "Each memory block can be placed in exactly one line: line = block number mod number of lines.",
      why: "The simplest and fastest lookup: one line to check, one tag comparator.",
      how: "Split the address into tag | line index | offset. Go to the indexed line, compare its tag with the address tag.",
      when: "Suffers <b>conflict misses</b>: two blocks with the same index evict each other even when the rest of the cache is empty. Classic GATE trace: work out each address's index and tag, then follow the sequence.",
      f: "line = block mod lines        tag = block div lines",
      gate: ["2022-q54", "2025-cs1-q36", "2025-cs2-q39"] },
    { name: "Fully associative mapping",
      what: "A block can be placed in any line. The address is just tag | offset (the tag is the whole block number).",
      why: "No conflict misses: a block is only evicted when the cache is truly full.",
      how: "Compare the address tag with every line's tag in parallel (one comparator per line, implemented as content-addressable memory). A replacement policy chooses a victim when full.",
      when: "Practical only for small structures (TLBs, small caches) because of the many comparators and long tags." },
    { name: "Set-associative mapping",
      what: "Lines are grouped into sets of k (k-way). A block maps to one set (set = block mod number of sets) and may use any line in it.",
      why: "Gets most of the benefit of full associativity (far fewer conflict misses) with only k comparators.",
      how: "Number of sets = lines / k. Address = tag | set index | offset. Compare the tag with the k lines of the set in parallel; replace within the set (usually LRU).",
      when: `<p>Tag bits depend only on cache size and associativity, not block size: index + offset = log<sub>2</sub>(cache size / k), so tag = address bits − log<sub>2</sub>(cache size / k).</p><p>More ways is not always better for a fixed cache: doubling k halves the number of sets, so blocks that were spread over two sets may now crowd into one (see the worked example).</p>`,
      f: "sets = lines / k     index = log2(sets)\ntag = address bits − log2(cache size / k)",
      gate: ["2023-q64"] },
    { name: "Tag storage and overhead",
      what: "The extra bits stored with each line besides the data: tag, valid bit, dirty bit (write-back), replacement bits (LRU).",
      why: "They are real hardware cost and a frequent \"how many bits\" question.",
      how: "Bits per line = tag + valid + dirty (if write-back) + LRU bits (log<sub>2</sub> k per line for k-way, or as the question defines). Total = lines × that.",
      when: "Read exactly which bits the question includes; \"bits required to store all the tags\" means tag bits × lines only.",
      f: "total metadata = lines × (tag + valid + dirty + replacement bits)",
      gate: ["2025-cs1-q36"] },
    { name: "Replacement policies",
      what: "Which line in the set to evict on a miss when the set is full: <b>LRU</b> (least recently used), <b>FIFO</b>, <b>random</b>, LFU.",
      why: "Direct-mapped caches have no choice; for associative caches the policy decides how well temporal locality is exploited.",
      how: "LRU tracks the order of use within each set (exact for 2-way with one bit; approximations such as pseudo-LRU for larger k).",
      when: "Same ideas as page replacement, but done in hardware every access, so cheap approximations matter more than optimality." },
    { name: "Write policies",
      what: `<ul><li><b>Write-through</b>: every write updates the cache and memory. No dirty bit needed; eviction never writes back.</li><li><b>Write-back</b>: writes update only the cache and set the <b>dirty</b> bit; the block is written to memory when a dirty block is evicted.</li><li>On a write miss: <b>write-allocate</b> loads the block then writes it; <b>no-write-allocate</b> writes straight to memory.</li></ul>`,
      why: "Writes must reach memory eventually; the policy trades memory traffic against simplicity and consistency.",
      how: "Usual pairings: write-back + write-allocate, write-through + no-write-allocate (often with a write buffer so the CPU does not wait).",
      when: `<p>Write-back: a read miss <em>can</em> evict a dirty block and trigger a write-back; a write hit sets the dirty bit (it may change 0 → 1). Write-through: no dirty bits; an eviction or read miss never writes a block back; every write hit still goes to memory.</p>`,
      gate: ["2022-q24", "2024-cs1-q53"] },
    { name: "Why misses happen: the three Cs",
      what: "<b>Compulsory</b> (cold): first access to a block. <b>Capacity</b>: the working set is larger than the cache. <b>Conflict</b>: too many active blocks map to the same set even though the cache has room.",
      why: "Each kind has a different cure, so classifying misses tells you which design change helps.",
      how: "Compulsory: larger blocks or prefetching. Capacity: a larger cache. Conflict: more associativity (a fully associative cache has none) or better address layout.",
      when: "Conflict misses = misses of this cache − misses of a fully associative cache of the same size. Compulsory = number of distinct blocks touched." },
    { name: "Block size trade-offs",
      what: "How many bytes each line holds.",
      why: "Larger blocks capture more spatial locality, but for a fixed cache size they mean fewer lines.",
      how: "Increasing block size: fewer compulsory misses; higher miss penalty (more bytes to move); fewer lines, so more conflict and capacity misses in small caches. Miss rate first falls, then rises.",
      when: "There is a best block size for each cache size; typical values are 32–128 bytes." },
  ],

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="cs-ab">Address bits</label><input id="cs-ab" type="number" min="4" max="64" value="16">
        <label for="cs-c">Cache bytes</label><input id="cs-c" type="number" min="1" value="128">
        <label for="cs-b">Block bytes</label><input id="cs-b" type="number" min="1" value="16">
        <label for="cs-k">Ways</label><select id="cs-k"><option value="1" selected>1 (direct)</option><option>2</option><option>4</option><option>8</option><option value="0">Fully associative</option></select></div>
      <div class="row" style="margin-top:8px"><label for="cs-seq">Byte addresses (0x… or decimal)</label><input id="cs-seq" value="0x00 0x40 0x80 0x04 0x44 0xC0 0x08 0x84" style="flex:1 1 20em"></div>
      <div class="gantt" id="cs-bar"></div>
      <div class="stats" id="cs-st"></div>
      <div class="scroll"><table><thead><tr><th>Address</th><th>Block</th><th>Set</th><th>Tag</th><th>Result</th><th>Evicted block</th><th>Set contents after</th></tr></thead><tbody id="cs-rows"></tbody></table></div>
      <p class="mute small">Sample sequence. LRU replacement within a set. Cache and block sizes must be powers of two.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const run = () => {
        const ab = +g("#cs-ab").value, C = +g("#cs-c").value, B = +g("#cs-b").value, kv = +g("#cs-k").value;
        const lines = C / B, k = kv === 0 ? lines : Math.min(kv, lines);
        if (!(Number.isInteger(Math.log2(C)) && Number.isInteger(Math.log2(B)) && lines >= 1)) { g("#cs-st").innerHTML = `<p class="badline">Use powers of two, with the block no larger than the cache.</p>`; return; }
        const sp = COA.split(ab, C, B, k), sets = lines / k;
        g("#cs-bar").innerHTML = [["tag", sp.tag, "#0a5cff"], ["index", sp.index, "#7a3fd0"], ["offset", sp.offset, "#e6261f"]].filter((p) => p[1] > 0).map((p) => `<div style="flex:${p[1]};background:${p[2]}">${p[0]} ${p[1]}</div>`).join("");
        const seq = g("#cs-seq").value.split(/[\s,]+/).filter(Boolean).map((x) => (/^0x/i.test(x) ? parseInt(x, 16) : +x)).filter((x) => Number.isFinite(x) && x >= 0).slice(0, 40);
        const r = COA.simulate(seq, sets, k, B);
        const hx = (n) => "0x" + n.toString(16).toUpperCase();
        g("#cs-st").innerHTML = `<div><span>Lines / sets</span><b class="big">${lines} / ${sets}</b></div><div><span>Hits</span><b class="big">${r.hits}</b></div><div><span>Misses</span><b class="big">${r.misses}</b></div><div><span>Hit rate</span><b class="big">${seq.length ? Math.round((r.hits / seq.length) * 100) : 0}%</b></div><div><span>Tag bits stored</span><b class="big">${sp.tagStore}</b><div class="small mute">${lines} lines × ${sp.tag}</div></div>`;
        g("#cs-rows").innerHTML = r.steps.map((s) => `<tr><td class="mono">${hx(s.addr)}</td><td>${s.blk}</td><td>${s.set}</td><td>${s.tag}</td><td class="${s.hit ? "okline" : "badline"}">${s.hit ? "Hit" : "Miss"}</td><td>${s.victim ?? ""}</td><td class="mono">[${s.state[s.set].join(", ")}]</td></tr>`).join("");
      };
      root.querySelectorAll("input,select").forEach((el) => el.addEventListener("input", run));
      run();
    },
  },

  examples: [
    { title: "Splitting an address", q: "32-bit byte addresses, 32 KB cache, 64-byte blocks, 4-way set associative. Find offset, index and tag bits, and the total tag storage.",
      steps: ["Offset: log<sub>2</sub> 64 = 6.", "Lines: 32K / 64 = 512; sets: 512 / 4 = 128 → index 7 bits.", "Tag: 32 − 7 − 6 = 19 (check: 32 − log<sub>2</sub>(32K / 4) = 32 − 13 = 19).", "Tag storage: 512 × 19 = 9,728 bits (plus valid/dirty bits if asked)."], ans: "6 / 7 / 19 bits; 9,728 tag bits." },
    { title: "Direct vs 2-way vs fully associative on one sequence", q: "A 128-byte cache with 16-byte blocks (8 lines) receives byte addresses 0x00, 0x40, 0x80, 0x04, 0x44, 0xC0, 0x08, 0x84. Count hits for direct-mapped, 2-way (LRU) and fully associative (LRU).",
      steps: ["Blocks: 0, 4, 8, 0, 4, 12, 0, 8 (address div 16).", "Direct (8 lines, line = block mod 8): 0→0, 4→4, 8→0 evicts 0, 0→0 evicts 8, 4 hit, 12→4 evicts 4, 0 hit, 8→0 evicts 0. <b>2 hits.</b>", "2-way (4 sets, set = block mod 4): every block maps to set 0, which holds only 2. Cycling through 3–4 blocks with LRU, every access misses. <b>0 hits.</b>", "Fully associative: only 4 distinct blocks, all fit; only the 4 first-time accesses miss. <b>4 hits.</b>"], ans: "2, 0 and 4. Higher associativity halved the sets and made every block collide. Change \"Ways\" in the simulator to watch it." },
    { title: "Write-through vs write-back traffic", q: "A program writes 1,000 times to words of one block that stays in the cache, then the block is evicted. How many memory writes under write-through and write-back?",
      steps: ["Write-through: every write goes to memory: 1,000 writes; eviction writes nothing.", "Write-back: writes only mark the block dirty; on eviction the whole block is written once."], ans: "1,000 word writes vs 1 block write." },
  ],

  traps: [
    ["Tag bits ignore block size", "tag = address bits − log<sub>2</sub>(cache size / ways). Block size only moves bits between index and offset."],
    ["Sets, not lines", "For k-way, the index selects one of lines / k sets."],
    ["Write-back read misses", "A read miss in a write-back cache can evict a dirty block and cause a write-back."],
    ["Write-through has no dirty bit", "And its evictions never write data back."],
    ["More ways can hurt", "For a fixed size, more ways means fewer sets; a specific access pattern can get worse."],
    ["Same block, different words", "Two addresses in the same block (same tag and index) share a line: the second is a hit."],
  ],

  quiz: [
    { type: "nat", q: "Direct-mapped 16 KB cache, 32-byte blocks, 32-bit address. Tag bits?", ans: 18, why: "Offset 5, lines 512 → index 9, tag 32 − 14 = 18." },
    { type: "nat", q: "In a direct-mapped cache with 8 lines, which line does memory block 37 go to?", ans: 5, why: "37 mod 8 = 5." },
    { type: "mcq", q: "Which write policy needs a dirty bit?", opts: ["Write-through", "Write-back", "No-write-allocate", "All of them"], ans: 1, why: "Only write-back must know whether an evicted block differs from memory." },
    { type: "mcq", q: "Conflict misses are eliminated by:", opts: ["A larger block size", "A fully associative cache", "Write-back policy", "Prefetching"], ans: 1, why: "Any block can use any line, so blocks never collide in a set." },
    { type: "nat", q: "A 4-way set-associative cache has 256 lines. Index bits?", ans: 6, why: "256 / 4 = 64 sets." },
    { type: "msq", q: "For a fixed cache size, increasing the block size:", opts: ["Tends to reduce compulsory misses", "Increases the miss penalty", "Always reduces the miss rate", "Reduces the number of lines"], ans: [0, 1, 3], why: "Beyond a point the miss rate rises again because there are too few lines." },
  ],
});
