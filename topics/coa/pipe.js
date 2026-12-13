TOPICS.push({
  id: "coa-pipe", subject: "coa",
  name: "Instruction pipelining",
  short: "Pipelining",
  color: "amber",
  what: "Overlapping instructions like an assembly line: cycle time, speedup and throughput, and the three hazards (structural, data, control) that force stalls, with forwarding and branch prediction as the cures.",

  idea: `<div class="two"><div class="idea">
    <p>A laundry has a washer, a dryer and a folding table. Doing one load start to finish before starting the next wastes the washer while the dryer runs. Instead, start load 2 in the washer as soon as load 1 moves to the dryer. Each load still takes as long, but a load <b>finishes</b> every stage-time: <b>throughput</b> rises, <b>latency</b> does not drop.</p>
    <p>A processor does the same with instruction stages: <b>IF</b> (fetch), <b>ID</b> (decode, read registers), <b>EX</b> (ALU), <b>MEM</b> (data memory), <b>WB</b> (write register). The trouble starts when an instruction needs something that is not ready yet: a result still in the pipe (<b>data hazard</b>), the next instruction's address after a branch (<b>control hazard</b>), or a busy unit (<b>structural hazard</b>). Then it must wait: a <b>stall</b>.</p>
  </div><div>
    <div class="f">cycle  = max(stage delays) + latch delay
time   = (k + n − 1) × cycle
CPI    = 1 + stall cycles per instruction</div>
    <div class="analogy">The slowest stage sets the beat for every stage, so balancing stage delays matters as much as adding stages.</div>
  </div></div>`,

  deep: [
    { name: "What pipelining buys (and what it doesn't)",
      what: "Splitting instruction execution into k stages separated by latches (pipeline registers), so k instructions are in progress at once, each in a different stage.",
      why: "Ideally one instruction completes per cycle instead of one per k cycles, without making any single stage faster.",
      how: "At every clock edge each instruction moves to the next stage, and latches hold the intermediate values (instruction, operands, ALU result) between stages.",
      when: "It improves throughput, not latency: one instruction actually takes slightly longer (latch overhead, cycle set by the slowest stage). It helps only when there is a long stream of independent instructions." },
    { name: "Cycle time and total execution time",
      what: "The clock period of a pipeline and the time to run n instructions on it.",
      why: "These two formulas answer most numeric pipelining questions.",
      how: `<ul><li>Cycle time = slowest stage delay + latch (register) delay.</li><li>The first instruction needs k cycles to come out; each of the other n − 1 finishes one cycle later: total = (k + n − 1) cycles.</li><li>A non-pipelined processor takes the sum of the stage delays per instruction (no latches) if not stated otherwise.</li></ul>`,
      when: "Use the slowest stage even if others are faster; with unequal stages, speedup is less than k. If one instruction is fetched every cycle and there are no hazards, nothing else changes the count.",
      f: "cycle = max(stage) + latch\ntime(n) = (k + n − 1) × cycle",
      gate: ["2023-q33", "2025-cs2-q56"] },
    { name: "Speedup, efficiency and throughput",
      what: "<b>Speedup</b> = non-pipelined time / pipelined time. <b>Throughput</b> = instructions completed per unit time. <b>Efficiency</b> = speedup / k (fraction of stage slots doing useful work).",
      why: "They measure how close a real pipeline gets to the ideal k-times improvement.",
      how: "For n instructions with equal stages of time t and no latch overhead: speedup = n·k·t / ((k + n − 1)·t) = nk / (k + n − 1), which tends to k as n grows.",
      when: "The maximum speedup is k only with equal stages, no latch delay, no stalls and n → ∞. In questions with stalls, compare time per instruction: (non-pipelined CPI × its cycle) / (pipelined CPI × its cycle).",
      f: "speedup = nk / (k + n − 1) → k as n → ∞\nwith stalls: speedup = (CPI_np × cycle_np) / ((1 + stalls) × cycle_p)" },
    { name: "Stalls and effective CPI",
      what: "A <b>stall</b> (bubble) is a cycle in which a stage does no useful work because an instruction must wait.",
      why: "Every stall cycle adds directly to CPI, eating into the speedup.",
      how: "Average stall cycles per instruction = Σ (fraction of instructions with that hazard × stall cycles each). Effective CPI = 1 + that sum.",
      when: "Apply each hazard type to its own fraction of instructions (e.g. 20% with 2 stall cycles and 20% with 3: CPI = 1 + 0.4 + 0.6 = 2).",
      f: "CPI = 1 + Σ fᵢ × stallsᵢ",
      gate: ["2024-cs2-q58"] },
    { name: "Structural hazards",
      what: "Two instructions need the same hardware resource in the same cycle.",
      why: "Duplicating every resource is expensive, so designs sometimes share.",
      how: "Classic case: a single memory for instructions and data, so IF of one instruction collides with MEM of a load. Fixes: separate instruction and data caches (Harvard style), more ports, or stall.",
      when: "A register file written in the first half of a cycle and read in the second half avoids the WB/ID collision; that is why without forwarding an instruction can read in ID in the same cycle an earlier one writes in WB." },
    { name: "Data dependences: RAW, WAR, WAW",
      what: "<b>RAW</b> (read after write, true dependence): a later instruction reads a register an earlier one writes. <b>WAR</b> (anti-dependence): a later instruction writes a register an earlier one reads. <b>WAW</b> (output dependence): both write the same register.",
      why: "Reordering or overlapping instructions is only safe if these orders are preserved.",
      how: "For each pair (earlier i, later j): j reads i's destination → RAW; j writes something i reads → WAR; both write the same register → WAW. A later write to the same register in between breaks the chain.",
      when: "In a simple in-order 5-stage pipeline only RAW causes stalls (reads happen in ID before any later write). WAR and WAW matter in out-of-order and superscalar machines, where they are removed by register renaming.",
      gate: ["2024-cs2-q31"] },
    { name: "Forwarding and the load-use hazard",
      what: "<b>Forwarding</b> (bypassing) sends a result from a later pipeline latch (EX/MEM or MEM/WB) straight to the ALU input of a following instruction, without waiting for it to be written to the register file.",
      why: "Without it, a dependent instruction must wait until the producer reaches WB: 2 stalls for back-to-back dependent ALU instructions.",
      how: "Extra multiplexers at the ALU inputs and comparison logic detect when a source register matches a destination still in the pipe. ALU result available after EX → the next instruction's EX can use it with no stall. A load's data is available only after MEM → an immediately following user must stall 1 cycle even with forwarding.",
      when: "Forwarding needs extra hardware and cannot remove every stall (load-use still costs one). Compilers reorder code to put an independent instruction after a load.",
      gate: ["2024-cs1-q30"] },
    { name: "Control hazards",
      what: "After a branch, the pipeline does not know which instruction to fetch next until the branch is resolved; instructions fetched meanwhile may be wrong.",
      why: "Branches are 15–30% of instructions, so even a small penalty each adds a lot of CPI.",
      how: "If the branch is resolved in stage s, the s − 1 instructions fetched after it are flushed when it is taken (or always, if the pipeline simply stalls): branch penalty = s − 1 cycles.",
      when: "CPI = 1 + branch fraction × penalty (× fraction mispredicted, with prediction). Read whether the penalty applies to all branches, taken branches or mispredicted ones.",
      f: "CPI = 1 + f_branch × P_mispredict × penalty",
      gate: ["2022-q61"] },
    { name: "Reducing the branch penalty",
      what: "<b>Early resolution</b> (compute the target and condition in ID), <b>static prediction</b> (always not-taken, or backward taken / forward not-taken), <b>dynamic prediction</b> (branch history tables, 2-bit counters), <b>delayed branch</b> (always execute the instruction after the branch; the compiler fills the slot).",
      why: "Each removes some or all of the stall cycles per branch.",
      how: "With a predictor of accuracy a, only (1 − a) of branches pay the penalty. A 2-bit counter changes prediction only after two wrong guesses in a row, so a loop branch is mispredicted once per loop exit instead of twice.",
      when: "Speedup from prediction = CPI without / CPI with (same clock). A delay slot only helps if the compiler finds a useful independent instruction to put in it." },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Pipeline diagram (IF ID EX MEM WB)</h3>
      <div class="row"><label for="pp-code" style="align-self:flex-start">Instructions</label><textarea id="pp-code" rows="5" style="flex:1 1 18em;font:15px/1.5 'JetBrains Mono',ui-monospace,Consolas,monospace;padding:8px;border:2px solid var(--rule);border-radius:8px;background:var(--bg);color:inherit">lw  r1, 0(r2)
add r3, r1, r4
sub r5, r3, r6
sw  r5, 4(r2)</textarea></div>
      <div class="row" style="margin-top:8px"><label><input type="checkbox" id="pp-fwd" checked style="min-height:auto"> Forwarding</label></div>
      <div class="stats" id="pp-st"></div>
      <div class="scroll"><table id="pp-grid" style="text-align:center"></table></div>
      <p id="pp-deps" class="small"></p>
      <p class="mute small">Sample program. Format: <code>op dest, src, src</code>; loads <code>lw rd, off(rs)</code>; stores <code>sw rs, off(rb)</code> and branches write no register. No structural hazards; branches are not predicted here (see the speed calculator). Without forwarding, a register can be read in the same cycle it is written back.</p>
      <h3>Pipeline speed calculator</h3>
      <div class="row"><label for="ps-d">Stage delays (ns)</label><input id="ps-d" value="150, 120, 160, 140" style="width:14em"><label for="ps-l">Latch (ns)</label><input id="ps-l" type="number" step="any" value="10"><label for="ps-n">Instructions</label><input id="ps-n" type="number" min="1" value="100"><label for="ps-s">Stall cycles / instr</label><input id="ps-s" type="number" step="any" min="0" value="0"></div>
      <div class="stats" id="ps-out"></div>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const isReg = (t) => /^(r|R|x|\$)\w*\d+$|^R\d+$/.test(t);
      const parse = () => g("#pp-code").value.split("\n").map((l) => l.replace(/[;#].*/, "").trim()).filter(Boolean).slice(0, 12).map((l) => {
        const tk = l.split(/[\s,()]+/).filter(Boolean), op = tk[0].toLowerCase(), regs = tk.slice(1).filter(isReg).map((r) => r.toLowerCase());
        const noDest = /^s[bhwd]$|^sw|^b|^j/.test(op);
        return { op: /^l[bhwd]/.test(op) ? "lw" : op, text: l, d: noDest ? null : regs[0] || null, s: noDest ? regs : regs.slice(1) };
      });
      const run = () => {
        const P = parse(); if (!P.length) return;
        const r = COA.pipeline(P, g("#pp-fwd").checked), last = r.total;
        g("#pp-st").innerHTML = `<div><span>Total cycles</span><b class="big">${r.total}</b></div><div><span>Ideal (no hazards)</span><b class="big">${r.ideal}</b></div><div><span>Stall cycles</span><b class="big ${r.stalls ? "badline" : "okline"}">${r.stalls}</b></div><div><span>CPI for this run</span><b class="big">${+(r.total / P.length).toFixed(2)}</b><div class="small mute">including the 4-cycle fill</div></div>`;
        const cell = (row, c) => {
          if (c >= row.IF && c < row.ID) return c === row.IF ? "IF" : "<span class='mute'>IF</span>";
          if (c >= row.ID && c < row.EX) return c === row.ID ? "ID" : "<b class='badline'>stall</b>";
          return { [row.EX]: "EX", [row.MEM]: "MEM", [row.WB]: "WB" }[c] || "";
        };
        g("#pp-grid").innerHTML = `<tr><th style="text-align:left">Instruction</th>${Array.from({ length: last }, (_, i) => `<th>${i + 1}</th>`).join("")}</tr>` +
          r.rows.map((row, i) => `<tr><td style="text-align:left;white-space:nowrap" class="mono">I${i + 1}: ${P[i].text.replace(/</g, "&lt;")}</td>${Array.from({ length: last }, (_, c) => `<td>${cell(row, c + 1)}</td>`).join("")}</tr>`).join("");
        const d = COA.deps(P);
        g("#pp-deps").innerHTML = d.length ? "<b>Dependences:</b> " + d.map((x) => `${x.type} on ${x.r} I${x.i + 1}→I${x.j + 1}`).join("; ") + (r.rows.some((x) => x.why) ? ". <b>Stalls caused by:</b> " + r.rows.map((x, i) => (x.why ? `I${i + 1} waits for ${x.why} (${x.stall})` : "")).filter(Boolean).join("; ") : "") : "No dependences.";
      };
      const speed = () => {
        const d = g("#ps-d").value.split(/[\s,]+/).map(Number).filter((x) => x > 0); if (!d.length) return;
        const L = +g("#ps-l").value || 0, n = +g("#ps-n").value || 1, s = +g("#ps-s").value || 0, k = d.length;
        const cyc = Math.max(...d) + L, np = d.reduce((a, b) => a + b, 0), tp = (k + n - 1 + s * n) * cyc;
        g("#ps-out").innerHTML = `<div><span>Cycle time</span><b class="big">${cyc} ns</b></div><div><span>Pipelined time</span><b class="big">${+tp.toFixed(2)} ns</b><div class="small mute">(${k} + ${n} − 1${s ? " + " + s + "×" + n : ""}) × ${cyc}</div></div><div><span>Non-pipelined time</span><b class="big">${np * n} ns</b><div class="small mute">${n} × ${np}</div></div><div><span>Speedup</span><b class="big">${+(np * n / tp).toFixed(3)}</b><div class="small mute">limit ${+(np / cyc).toFixed(2)} as n grows${s ? ", no stalls" : ""}</div></div>`;
      };
      g("#pp-code").addEventListener("input", run); g("#pp-fwd").addEventListener("change", run);
      root.querySelectorAll("#ps-d,#ps-l,#ps-n,#ps-s").forEach((el) => el.addEventListener("input", speed));
      run(); speed();
    },
  },

  examples: [
    { title: "Time and speedup with unequal stages", q: "A 4-stage pipeline has stage delays 150, 120, 160 and 140 ns and a 10 ns latch delay. Time for 100 instructions, and speedup over a non-pipelined processor (570 ns per instruction)?",
      steps: ["Cycle = 160 + 10 = 170 ns.", "Time = (4 + 100 − 1) × 170 = 103 × 170 = 17,510 ns.", "Non-pipelined: 100 × 570 = 57,000 ns. Speedup = 57,000 / 17,510 ≈ 3.26 (not 4: unequal stages and latch overhead)."], ans: "17,510 ns; speedup ≈ 3.26 (the speed calculator's default)." },
    { title: "Stalls with and without forwarding", q: "<code>lw r1,0(r2); add r3,r1,r4; sub r5,r3,r6; sw r5,4(r2)</code> on a 5-stage pipeline. Total cycles with and without forwarding?",
      steps: ["Ideal: 5 + 4 − 1 = 8 cycles.", "With forwarding: add needs r1 from a load → load-use, 1 stall. sub gets r3 forwarded from add's EX, and sw gets r5 from sub's EX: no stalls. Total 9.", "Without forwarding: each instruction depends on the previous one and must wait until its WB (reading in the same cycle): 2 stalls each → 6 stalls. Total 14."], ans: "9 cycles with forwarding, 14 without. This is the diagram's default program; untick Forwarding to compare." },
    { title: "Branch prediction speedup", q: "20% of instructions are branches with a 3-cycle penalty on a pipeline with base CPI 1. A predictor is correct 75% of the time and removes the penalty when correct. Speedup?",
      steps: ["Without: CPI = 1 + 0.2 × 3 = 1.6.", "With: CPI = 1 + 0.2 × 0.25 × 3 = 1.15.", "Same clock: speedup = 1.6 / 1.15."], ans: "≈ 1.39" },
  ],

  traps: [
    ["Slowest stage sets the clock", "Use max(stage delays) + latch, never the average."],
    ["k + n − 1", "The first instruction takes k cycles, then one per cycle: not n × k, not n."],
    ["Latency does not improve", "Pipelining raises throughput; a single instruction takes as long or longer."],
    ["Only RAW stalls in-order pipelines", "WAR and WAW are dependences to identify, but they do not stall a simple 5-stage pipeline."],
    ["Load-use survives forwarding", "A load's result exists only after MEM: one stall if the next instruction uses it."],
    ["Weight each stall by its fraction", "CPI = 1 + Σ (fraction × stall cycles); a penalty on mispredictions only applies to the mispredicted fraction."],
  ],

  quiz: [
    { type: "nat", q: "A 4-stage pipeline with a 10 ns cycle runs 50 instructions without stalls. Total time in ns?", ans: 530, why: "(4 + 50 − 1) × 10 = 530." },
    { type: "nat", q: "Maximum speedup of an ideal 6-stage pipeline with equal stages, as the number of instructions grows?", ans: 6, why: "nk / (k + n − 1) → k." },
    { type: "nat", q: "In a 5-stage pipeline with full forwarding, how many stall cycles does an instruction that uses the result of the immediately preceding load suffer?", ans: 1, why: "The loaded value is available only after MEM." },
    { type: "mcq", q: "I1: ADD R1, R2, R3; I2: SUB R2, R4, R5. The dependence between I1 and I2 is:", opts: ["RAW on R2", "WAR on R2", "WAW on R2", "None"], ans: 1, why: "I1 reads R2, I2 later writes it." },
    { type: "nat", q: "25% of instructions are branches with a 2-cycle penalty; base CPI is 1. Effective CPI?", ans: 1.5, tol: 0.001, why: "1 + 0.25 × 2." },
    { type: "msq", q: "Which determine a pipeline's cycle time?", opts: ["Delay of the slowest stage", "Latch (pipeline register) delay", "Number of instructions", "Branch frequency"], ans: [0, 1], why: "Instruction count and branches change total time and CPI, not the clock period." },
  ],
});
