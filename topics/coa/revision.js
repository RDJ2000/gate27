TOPICS.push({
  id: "coa-revision", subject: "coa",
  name: "Revision sheet",
  short: "Revision",
  color: "ink",
  what: "Every formula and must-remember fact from the Computer Organization chapters on one page, then a mixed self-check.",
  extra: [
    ["sheet", "Everything on one page", `<div class="sheet">
      <div class="blk" style="--k:var(--red)"><h3>Instructions and performance</h3><ul>
        <li>Field bits = ⌈log₂(count)⌉; immediate = word − opcode − mode − register fields.</li>
        <li>Expanding opcodes: unused patterns × 2^(freed field bits).</li>
        <li>CPU time = instructions × CPI / clock rate. Avg CPI = Σ fᵢ·CPIᵢ.</li>
        <li>ISA: registers, formats, modes. Not ISA: cache size, clock, pipeline depth.</li></ul></div>
      <div class="blk" style="--k:var(--blue)"><h3>Addressing modes</h3><ul>
        <li>Immediate: operand in instruction. Direct: EA = A. Indirect: EA = M[A].</li>
        <li>Register indirect: EA = R. Indexed/based: EA = A + R. PC-relative: EA = PC(next) + offset.</li>
        <li>Operand memory reads: imm 0, reg 0, direct 1, reg-indirect 1, displacement 1, indirect 2.</li></ul></div>
      <div class="blk" style="--k:var(--amber)"><h3>ALU and numbers</h3><ul>
        <li>n-bit two's complement: −2ⁿ⁻¹ … 2ⁿ⁻¹ − 1. Sign-magnitude and 1's: two zeros.</li>
        <li>Overflow: same-sign operands, different-sign result; = c_in(MSB) ⊕ c_out(MSB).</li>
        <li>Booth: count bit changes in Q with a 0 appended; 10 → subtract, 01 → add.</li>
        <li>IEEE single: 1 | 8 (bias 127) | 23; value (−1)ˢ × 1.f × 2^(e−127).</li>
        <li>e = 0: zero/denormal; e = 255: ∞ (f = 0) or NaN. Max finite: e = 254, f all 1s.</li>
        <li>× 2ᵏ only adds k to the exponent field.</li></ul></div>
      <div class="blk" style="--k:var(--green)"><h3>Data path and control</h3><ul>
        <li>Single bus: one transfer per cycle; R3 ← R1 + R2 takes 3 cycles.</li>
        <li>Hardwired: fast, rigid (RISC). Microprogrammed: flexible, slower (CISC).</li>
        <li>Horizontal: 1 bit/signal. Vertical group: ⌈log₂(k + 1)⌉ bits with a none code.</li>
        <li>Next-address field = ⌈log₂(control memory words)⌉.</li></ul></div>
      <div class="blk" style="--k:var(--red)"><h3>Memory hierarchy</h3><ul>
        <li>AMAT = t_hit + m × penalty; nested: t1 + m1(t2 + m2·t_mem).</li>
        <li>Total-time form: h1t1 + (1−h1)h2t2 + (1−h1)(1−h2)t_mem.</li>
        <li>CPI = CPI_ideal + m_I·P + f_mem·m_D·P.</li>
        <li>Chips = (N/W) × (B/b); decoder on log₂(N/W) address bits.</li>
        <li>Low-order interleaving: module = address mod k.</li></ul></div>
      <div class="blk" style="--k:var(--blue)"><h3>Cache</h3><ul>
        <li>offset = log₂ B; sets = lines / k; index = log₂ sets; tag = address − index − offset.</li>
        <li>tag = address bits − log₂(cache size / ways), independent of block size.</li>
        <li>Direct: line = block mod lines. Fully associative: no conflict misses.</li>
        <li>Write-back: dirty bit, read miss may write back. Write-through: no dirty bit.</li>
        <li>Three Cs: compulsory, capacity, conflict.</li></ul></div>
      <div class="blk" style="--k:var(--amber)"><h3>Pipelining</h3><ul>
        <li>Cycle = max stage + latch. Time = (k + n − 1) × cycle.</li>
        <li>Ideal speedup → k; with stalls CPI = 1 + Σ fᵢ·stallsᵢ.</li>
        <li>RAW / WAR / WAW; only RAW stalls a simple in-order pipeline.</li>
        <li>Forwarding: ALU→ALU no stall; load-use 1 stall. Without: wait for WB.</li>
        <li>Branch CPI = 1 + f_branch × mispredict × penalty.</li></ul></div>
      <div class="blk" style="--k:var(--green)"><h3>I/O</h3><ul>
        <li>CPU fraction = events/s × cycles per event / clock.</li>
        <li>Programmed I/O: worst CPU use. DMA: best for bulk.</li>
        <li>Burst: fastest transfer; cycle stealing: CPU keeps running.</li>
        <li>Interrupt: finish instruction → save PC → load ISR address.</li>
        <li>Daisy chain: nearest the CPU wins.</li></ul></div>
    </div>`],
  ],
  quiz: [
    { type: "nat", q: "32-bit address, 64 KB 4-way set-associative cache with 32-byte blocks. Tag bits?", ans: 18, why: "32 − log₂(64K / 4) = 32 − 14 = 18." },
    { type: "nat", q: "5-stage pipeline, 2 ns cycle, 1,000 instructions, no stalls. Time in ns?", ans: 2008, why: "(5 + 1000 − 1) × 2 = 2008." },
    { type: "nat", q: "IEEE 754 single precision 0xC1200000 in decimal?", ans: -10, why: "Sign 1, exponent 130 → 2³, significand 1.25 → −10." },
    { type: "mcq", q: "Which 8-bit two's complement addition overflows?", opts: ["01111111 + 11111111", "10000000 + 01111111", "01000000 + 01000000", "11000000 + 11000000"], ans: 2, why: "64 + 64 = 128 > 127. The others: 127 − 1, −128 + 127, −64 − 64 = −128 (fits)." },
    { type: "nat", q: "Hit time 1 ns, miss rate 10%, miss penalty 50 ns. AMAT in ns?", ans: 6, why: "1 + 0.1 × 50." },
    { type: "mcq", q: "Which never causes a write-back to memory on eviction?", opts: ["Write-back cache", "Write-through cache", "Both", "Neither"], ans: 1, why: "Write-through memory is always up to date." },
  ],
});
