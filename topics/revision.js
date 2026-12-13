TOPICS.push({
  id: "revision",
  name: "Revision sheet",
  short: "Revision",
  color: "ink",
  what: "Every formula and must-remember fact from the line on one page, then a mixed self-check. Read it the week before the exam.",
  extra: [
    ["sheet", "Everything on one page", `<div class="sheet">
      <div class="blk" style="--k:var(--red)"><h3>Processes and threads</h3><ul>
        <li>States: new, ready, running, waiting, terminated. Waiting → ready, never waiting → running.</li>
        <li>n sequential fork(): 2<sup>n</sup> processes, 2<sup>n</sup> − 1 children. fork in a loop with print inside: 2<sup>n+1</sup> − 2 prints.</li>
        <li>fork returns 0 to child, child PID to parent, −1 on error.</li>
        <li>Threads share code, globals, heap, files; own stack, registers, PC.</li>
        <li>Many-to-one: a blocking call blocks every thread.</li>
        <li>System call = mode switch (user → kernel), not a context switch.</li></ul></div>
      <div class="blk" style="--k:var(--blue)"><h3>CPU scheduling</h3><ul>
        <li>TAT = CT − AT. WT = TAT − BT. RT = first run − AT.</li>
        <li>SJF optimal average WT (all available together); SRTF optimal overall.</li>
        <li>RR: big q → FCFS. New arrival at quantum end joins the queue first.</li>
        <li>Starvation: SJF, SRTF, priority. Fix: aging.</li>
        <li>τ(n+1) = α t(n) + (1 − α) τ(n).</li>
        <li>Efficiency with switch cost s: q / (q + s).</li></ul></div>
      <div class="blk" style="--k:var(--amber)"><h3>Synchronization</h3><ul>
        <li>Requirements: mutual exclusion, progress, bounded waiting.</li>
        <li>Strict alternation fails progress. Peterson satisfies all three (2 processes).</li>
        <li>TSL spinlock: no bounded waiting.</li>
        <li>Semaphore final = initial − #P + #V. Negative value = number blocked.</li>
        <li>Bounded buffer: empty = N, full = 0, mutex = 1; wait on empty/full before mutex.</li>
        <li>Two threads each doing x++ k times (k ≥ 2): final x in [2, 2k].</li></ul></div>
      <div class="blk" style="--k:var(--green)"><h3>Deadlock</h3><ul>
        <li>Mutual exclusion + hold and wait + no preemption + circular wait.</li>
        <li>RAG cycle: deadlock if single instances; only possible if multiple.</li>
        <li>Need = Max − Alloc. Safe ⇒ no deadlock; unsafe ⇏ deadlock.</li>
        <li>Request: ≤ Need (else error), ≤ Available (else wait), pretend, safe? grant.</li>
        <li>No deadlock iff R ≥ Σ(kᵢ − 1) + 1; equal needs: n(k − 1) + 1.</li></ul></div>
      <div class="blk" style="--k:var(--red)"><h3>Memory management</h3><ul>
        <li>Offset bits = log₂(page size). Pages = 2<sup>L − d</sup>. Table = pages × PTE.</li>
        <li>Levels = ⌈(L − d) / log₂(page size / PTE)⌉.</li>
        <li>EAT = h(t + m) + (1 − h)(t + (k + 1)m).</li>
        <li>Inverted table ∝ physical frames.</li>
        <li>Paging: internal fragmentation only. Segmentation: external only.</li>
        <li>Best fit leaves tiny holes; worst fit leaves big ones.</li></ul></div>
      <div class="blk" style="--k:var(--blue)"><h3>Virtual memory</h3><ul>
        <li>EAT = (1 − p)m + p × fault time. Convert ms to ns.</li>
        <li>FIFO: hits do not reorder. LRU: hits refresh.</li>
        <li>Optimal: evict the page used farthest in the future.</li>
        <li>Belady's anomaly: FIFO (not LRU, not Optimal: stack algorithms).</li>
        <li>Thrashing: high paging, low CPU. Working set W(t, Δ).</li>
        <li>Dirty bit saves write-backs of clean pages.</li></ul></div>
      <div class="blk" style="--k:var(--amber)"><h3>File systems</h3><ul>
        <li>n = B / p pointers per block. Max blocks = D + S·n + Dd·n² + T·n³.</li>
        <li>Bitmap = blocks / 8 bytes. FAT = blocks × entry size.</li>
        <li>Linked: block k needs k reads; FAT cached: 1.</li>
        <li>Contiguous: external fragmentation; linked: slow direct access; indexed: index overhead.</li>
        <li>Hard link: same inode, count. Soft link: path, may dangle.</li></ul></div>
      <div class="blk" style="--k:var(--green)"><h3>Disk scheduling</h3><ul>
        <li>Access = seek + latency + transfer. Average latency = half a rotation.</li>
        <li>SCAN goes to the edge; LOOK turns at the last request.</li>
        <li>C-SCAN / C-LOOK: one direction only; check whether the return jump counts.</li>
        <li>SSTF can starve; it is not optimal.</li>
        <li>Cylinders 0–199: last cylinder is 199.</li></ul></div>
    </div>`],
  ],
  quiz: [
    { type: "nat", q: "<code>fork(); fork(); fork();</code> How many child processes are created?", ans: 7, why: "2<sup>3</sup> − 1." },
    { type: "nat", q: "RR, q = 3. P1 (0, 4), P2 (1, 5), P3 (2, 2). Completion time of P2?", ans: 11, why: "P1 0–3, P2 3–6, P3 6–8, P1 8–9, P2 9–11." },
    { type: "nat", q: "Four processes each need at most 3 units. Minimum units so deadlock can never occur?", ans: 9, why: "4 × 2 + 1." },
    { type: "nat", q: "LRU, 3 frames: 7 0 1 2 0 3 0 4. Faults?", ans: 6, why: "7 0 1 fault, 2 faults (evicts 7), 0 hits, 3 faults (evicts 1), 0 hits, 4 faults (evicts 2): 6." },
    { type: "mcq", q: "Which never shows Belady's anomaly?", opts: ["FIFO", "Second chance", "LRU", "Random"], ans: 2, why: "LRU is a stack algorithm." },
    { type: "nat", q: "Block 4 KB, pointer 4 B. How many data blocks can one double-indirect pointer address? (in units of 2<sup>20</sup>, i.e. answer 1 for 2<sup>20</sup>)", ans: 1, why: "n = 1024, n² = 2<sup>20</sup>." },
  ],
});
