TOPICS.push({
  id: "coa-isa", subject: "coa",
  name: "Machine instructions and performance",
  short: "Instructions",
  color: "red",
  what: "What an instruction set is, how instructions are encoded into bits, how many operands they name, and how CPI and clock rate turn into execution time.",

  idea: `<div class="two"><div class="idea">
    <p>The <b>instruction set architecture</b> (ISA) is the contract between software and hardware: the list of instructions, registers, data types and addressing modes a programmer (or compiler) may use. How the chip implements them (pipelines, caches, clock speed) is the <b>microarchitecture</b>, free to change without breaking programs.</p>
    <p>Every instruction is a fixed pattern of bits split into <b>fields</b>: an <b>opcode</b> saying what to do and operand fields saying what to do it to. Designing a format is a budget problem: the word has a fixed number of bits, and every extra register, opcode or addressing mode takes bits from the others.</p>
    <p>Speed is then a product of three numbers: how many instructions, how many cycles each takes on average (<b>CPI</b>), and how long a cycle is.</p>
  </div><div>
    <div class="f">CPU time = instructions × CPI × cycle time
         = instructions × CPI / clock rate</div>
    <div class="analogy">Think of an instruction word as a form with boxes of fixed width. To add more registers you widen the register boxes, so the opcode or immediate box must shrink.</div>
  </div></div>`,

  deep: [
    { name: "ISA vs microarchitecture",
      what: "The <b>ISA</b> is everything visible to machine-language programs: instruction set and formats, registers (number and width), addressing modes, data types, memory model, interrupt behaviour. The <b>microarchitecture</b> is how a particular chip implements it: pipeline depth, cache sizes and levels, branch predictor, clock frequency.",
      why: "Separating them lets the same binary run on many generations of processors: new chips change the microarchitecture to go faster while keeping the ISA.",
      how: "Ask of each feature: could a correctly written program behave differently if it changed? Number of registers: yes (code names them), so ISA. Cache size: no (only speed changes), so microarchitecture.",
      when: "Classic trick question: cache size, number of cache levels, clock frequency and pipeline depth are <em>not</em> part of the ISA; register count, instruction formats and addressing modes are.",
      gate: ["2025-cs2-q28"] },
    { name: "The instruction cycle",
      what: "The repeating sequence a CPU follows for every instruction: <b>fetch</b> (read the instruction at PC into IR, advance PC), <b>decode</b> (work out the operation and operands), <b>fetch operands</b>, <b>execute</b>, <b>store result</b>, then check for interrupts.",
      why: "It is the basic model every later topic refines: addressing modes decide how operands are fetched, the control unit generates the steps, pipelining overlaps them.",
      how: `<ol><li>MAR ← PC; read memory; MBR ← word; IR ← MBR; PC ← PC + instruction size.</li><li>Decode IR's opcode.</li><li>Compute operand addresses (addressing mode) and read operands.</li><li>ALU performs the operation.</li><li>Write the result to a register or memory.</li><li>If an interrupt is pending, service it before the next fetch.</li></ol>`,
      when: "PC is incremented during fetch, so PC-relative addresses and return addresses use the address of the <em>next</em> instruction. Interrupts are recognised only between instructions." },
    { name: "Kinds of instructions",
      what: "<b>Data transfer</b> (load, store, move), <b>arithmetic and logic</b> (add, sub, and, or, shift), <b>control transfer</b> (jump, conditional branch, call, return), <b>I/O</b> and <b>system</b> instructions (trap, interrupt enable).",
      why: "A useful ISA needs all four kinds; the mix in real programs decides average CPI.",
      how: "Conditional branches test <b>flags</b> (zero, sign, carry, overflow) set by earlier ALU instructions, or compare registers directly. A call saves the return address (in a register or on the stack); return restores it.",
      when: "Shifts are cheap multiplies and divides by powers of two: <code>x &lt;&lt; 3</code> is x × 8. Compilers use them, and GATE asks you to fill them into assembly.",
      gate: ["2023-q41"] },
    { name: "Number of addresses: 3, 2, 1 and 0-address machines",
      what: "How many operands an arithmetic instruction names explicitly. <b>3-address</b>: ADD X, A, B. <b>2-address</b>: ADD X, A (X ← X + A). <b>1-address</b> (accumulator): ADD A (AC ← AC + A). <b>0-address</b> (stack): ADD pops two values and pushes the sum.",
      why: "Fewer addresses mean shorter instructions but more of them; more addresses mean fewer, longer instructions. It is the basic size-vs-count trade-off.",
      how: `<p>X = (A + B) × C written each way:</p><ul><li>3-address: ADD T, A, B; MUL X, T, C (2 instructions)</li><li>2-address: MOV X, A; ADD X, B; MUL X, C (3)</li><li>1-address: LOAD A; ADD B; MUL C; STORE X (4)</li><li>0-address: PUSH A; PUSH B; ADD; PUSH C; MUL; POP X (6)</li></ul>`,
      when: "0-address code is evaluated in postfix order (A B + C ×). Count instructions or memory references exactly as the question defines them; PUSH and POP are memory operations, stack-top ADD is not." },
    { name: "Instruction formats and field widths",
      what: "The layout of an instruction's bits: opcode field, register fields, addressing-mode field, immediate/displacement/address field. Formats can be <b>fixed length</b> (every instruction the same size, typical of RISC) or <b>variable length</b> (CISC).",
      why: "Field widths fix the limits of the machine: how many operations, how many registers, how large a constant or how far a jump.",
      how: `<ul><li>Register field = ⌈log<sub>2</sub>(number of registers)⌉ bits.</li><li>Opcode field = ⌈log<sub>2</sub>(number of operations)⌉ bits (plus any type bit).</li><li>Mode field = ⌈log<sub>2</sub>(number of modes)⌉ bits.</li><li>Whatever is left of the word goes to the immediate or address field; or, given the other fields, the leftover bits bound the number of opcodes (2<sup>leftover</sup>).</li></ul>`,
      when: "Always round up the log. Watch for unused fields in some formats and for a bit that only distinguishes instruction types; both take space.",
      f: "field bits = ⌈log2(count)⌉\nimmediate = word − opcode − mode − (register fields × register bits)",
      gate: ["2024-cs2-q57", "2024-cs2-q61", "2025-cs1-q37"] },
    { name: "Expanding opcodes",
      what: "A fixed-length format where instructions with fewer operands use the unused address bits as extra opcode bits.",
      why: "Lets a short instruction word encode many zero- and one-operand instructions while keeping enough bits for two- or three-operand ones.",
      how: "Start with the longest-operand class. With an opcode of k bits, it can use at most 2<sup>k</sup> − 1 patterns; each unused pattern becomes a prefix for the next class, which gains the bits of one address field: unused × 2<sup>(field bits)</sup> patterns available for it.",
      when: "Typical question: \"12-bit instructions, 4-bit address fields, 14 two-address instructions; how many one-address instructions at most?\" (16 − 14) × 2<sup>4</sup> = 32. If the question asks whether a mix is possible, check that each class leaves at least one pattern for the next." },
    { name: "RISC vs CISC",
      what: "<b>RISC</b>: few, simple, fixed-length instructions, load/store architecture (only loads and stores touch memory), many registers, few addressing modes, hardwired control. <b>CISC</b>: many instructions, variable length, memory operands in arithmetic instructions, many addressing modes, often microprogrammed.",
      why: "RISC makes every instruction easy to pipeline at about one cycle each; CISC makes programs shorter and was attractive when memory was expensive.",
      how: "RISC moves complexity into the compiler (more instructions, but each fast). CISC moves it into hardware or microcode (fewer instructions, more cycles each).",
      when: "Modern x86 chips are CISC outside and translate instructions into RISC-like micro-operations inside. In questions, \"load/store\", \"fixed length\" and \"large register file\" signal RISC." },
    { name: "CPU performance: CPI, clock and MIPS",
      what: "<b>CPI</b> = average clock cycles per instruction. <b>Clock rate</b> = cycles per second (cycle time = 1 / rate). <b>MIPS</b> = millions of instructions per second.",
      why: "These numbers turn design choices into time. They are how pipelining, caches and branch prediction are compared: each changes CPI or cycle time.",
      how: `<p>Average CPI over an instruction mix is a weighted average: Σ(fraction<sub>i</sub> × CPI<sub>i</sub>), or total cycles / total instructions when counts are given.</p><p>Speedup of design B over A = time<sub>A</sub> / time<sub>B</sub>; with the same instruction count and clock, that is CPI<sub>A</sub> / CPI<sub>B</sub>.</p>`,
      when: "Comparing machines with different ISAs by MIPS is misleading (one instruction does different amounts of work). If a question gives time and instruction mix and asks for cycle time, compute total cycles first, then divide.",
      f: "avg CPI = Σ fᵢ · CPIᵢ = total cycles / instructions\ntime = instructions × CPI / clock rate\nMIPS = clock rate / (CPI × 10^6)",
      gate: ["2025-cs2-q61"] },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Instruction format budget</h3>
      <div class="row"><label for="if-w">Word bits</label><input id="if-w" type="number" min="8" max="64" value="32">
        <label for="if-r">Registers</label><input id="if-r" type="number" min="1" value="32">
        <label for="if-k">Register fields</label><input id="if-k" type="number" min="0" max="4" value="2">
        <label for="if-m">Addressing modes</label><input id="if-m" type="number" min="1" value="1"></div>
      <div class="row" style="margin-top:8px"><label for="if-solve">Solve for</label><select id="if-solve"><option value="imm">Immediate bits, given opcodes</option><option value="op">Opcodes, given immediate bits</option></select>
        <label for="if-v" id="if-vl">Operations</label><input id="if-v" type="number" min="1" value="60"></div>
      <div class="gantt" id="if-bar"></div>
      <div class="stats" id="if-out"></div>
      <h3>Average CPI and execution time</h3>
      <div class="scroll"><table><thead><tr><th>Instruction type</th><th>CPI</th><th>Count (any unit, or %)</th></tr></thead><tbody id="cpi-rows"></tbody></table></div>
      <div class="row" style="margin-top:10px"><label for="cpi-n">Total instructions</label><input id="cpi-n" type="number" min="1" value="1000000000" style="width:12em"><label for="cpi-f">Clock (GHz)</label><input id="cpi-f" type="number" min="0.001" step="any" value="2"></div>
      <div class="stats" id="cpi-out"></div>
      <p class="mute small">Sample instruction mix. Counts are used as weights, so percentages or absolute counts both work.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const cl = (x) => (x <= 1 ? 0 : Math.ceil(Math.log2(x)));
      const fmt = () => {
        const W = +g("#if-w").value, R = +g("#if-r").value, k = +g("#if-k").value, M = +g("#if-m").value, solve = g("#if-solve").value, v = +g("#if-v").value;
        g("#if-vl").textContent = solve === "imm" ? "Operations" : "Immediate bits";
        const rb = cl(R), mb = cl(M);
        let ob, ib;
        if (solve === "imm") { ob = cl(v); ib = W - ob - mb - k * rb; } else { ib = v; ob = W - ib - mb - k * rb; }
        const parts = [["opcode", ob, "#e6261f"], ["mode", mb, "#7a3fd0"], ...Array.from({ length: k }, (_, i) => ["R" + (i + 1), rb, "#0a5cff"]), [solve === "imm" ? "immediate" : "imm", ib, "#00a05a"]].filter((p) => p[1] > 0);
        const bad = ib < 0 || ob < 0;
        g("#if-bar").innerHTML = bad ? "" : parts.map((p) => `<div style="flex:${p[1]};background:${p[2]}">${p[1] >= 3 ? p[0] + " " : ""}${p[1]}</div>`).join("");
        g("#if-out").innerHTML = bad ? `<p class="badline">Does not fit: the fields need ${ob + mb + k * rb + Math.max(ib, 0)} bits but the word has ${W}.</p>`
          : `<div><span>Register field</span><b class="big">${rb}</b></div><div><span>Mode field</span><b class="big">${mb}</b></div><div><span>Opcode field</span><b class="big">${ob}</b><div class="small mute">up to ${2 ** ob} opcodes</div></div><div><span>Immediate field</span><b class="big">${ib}</b><div class="small mute">signed range ${-(2 ** (ib - 1))} to ${2 ** (ib - 1) - 1}</div></div>`;
      };
      let rows = [["ALU", 1, 50], ["Load", 5, 20], ["Store", 3, 10], ["Branch", 2, 20]];
      const cpi = () => {
        g("#cpi-rows").innerHTML = rows.map((r, i) => `<tr><td>${r[0]}</td><td><input type="number" min="0" step="any" value="${r[1]}" data-i="${i}" data-k="1" aria-label="${r[0]} CPI"></td><td><input type="number" min="0" step="any" value="${r[2]}" data-i="${i}" data-k="2" aria-label="${r[0]} count"></td></tr>`).join("");
        calc();
      };
      const calc = () => {
        const tot = rows.reduce((s, r) => s + r[2], 0), avg = tot ? rows.reduce((s, r) => s + r[1] * r[2], 0) / tot : 0;
        const n = +g("#cpi-n").value, f = +g("#cpi-f").value * 1e9, time = (n * avg) / f;
        g("#cpi-out").innerHTML = `<div><span>Average CPI</span><b class="big">${+avg.toFixed(3)}</b><div class="small mute">${rows.map((r) => `${r[1]}×${+(r[2] / tot).toFixed(3)}`).join(" + ")}</div></div><div><span>Execution time</span><b class="big">${+time.toPrecision(4)} s</b></div><div><span>MIPS</span><b class="big">${+(f / avg / 1e6).toFixed(1)}</b></div><div><span>Cycle time</span><b class="big">${+(1 / f * 1e9).toPrecision(4)} ns</b></div>`;
      };
      g("#cpi-rows").addEventListener("input", (e) => { const t = e.target; if (t.dataset.i === undefined) return; rows[+t.dataset.i][+t.dataset.k] = +t.value || 0; calc(); });
      root.querySelectorAll("#if-w,#if-r,#if-k,#if-m,#if-solve,#if-v").forEach((el) => el.addEventListener("input", fmt));
      root.querySelectorAll("#cpi-n,#cpi-f").forEach((el) => el.addEventListener("input", calc));
      fmt(); cpi();
    },
  },

  examples: [
    { title: "How big can the immediate be?", q: "A 32-bit instruction has an opcode, two register fields and an immediate. The machine has 32 registers and 60 operations. How many bits are left for the immediate, and what signed range does it cover?",
      steps: ["Registers: ⌈log<sub>2</sub> 32⌉ = 5 bits each, 10 bits for two.", "Opcode: ⌈log<sub>2</sub> 60⌉ = 6 bits.", "Immediate: 32 − 6 − 10 = 16 bits; as a two's complement number, −32,768 to 32,767."], ans: "16 bits, −32768 to 32767. This is the calculator's default." },
    { title: "Expanding opcodes", q: "Instructions are 12 bits with 4-bit address fields. There are 14 two-address instructions. What is the largest number of one-address instructions possible?",
      steps: ["A two-address instruction is opcode (4) + address (4) + address (4), so the opcode has 16 patterns.", "14 are used; 2 patterns remain as prefixes for one-address instructions.", "A one-address instruction frees the second address field: 2 × 2<sup>4</sup> = 32 patterns."], ans: "32" },
    { title: "Average CPI and time", q: "A program of 10<sup>9</sup> instructions is 50% ALU (CPI 1), 20% loads (CPI 5), 10% stores (CPI 3) and 20% branches (CPI 2) on a 2 GHz processor. Find average CPI, execution time and MIPS.",
      steps: ["CPI = 0.5·1 + 0.2·5 + 0.1·3 + 0.2·2 = 0.5 + 1.0 + 0.3 + 0.4 = 2.2.", "Time = 10<sup>9</sup> × 2.2 / (2 × 10<sup>9</sup>) = 1.1 s.", "MIPS = 2000 / 2.2 ≈ 909."], ans: "CPI 2.2, 1.1 s, about 909 MIPS (the CPI calculator's sample)." },
  ],

  traps: [
    ["Round the logs up", "50 registers need 6 bits, not 5.64. 75 operations need 7 bits."],
    ["Type bits and unused fields count", "A bit that distinguishes R-type from I-type, or an unused field, still occupies the word."],
    ["Cache is not ISA", "Cache size, cache levels, clock rate and pipeline depth are microarchitecture; register count and formats are ISA."],
    ["Weighted, not plain, average", "Average CPI weights each type by how often it runs, not by how many types exist."],
    ["PC already advanced", "During execution PC points to the next instruction; relative branches and saved return addresses use that value."],
    ["Shift amount", "Multiplying by 8 is a left shift by 3, not by 8."],
  ],

  quiz: [
    { type: "nat", q: "16-bit instructions have an opcode, two register fields and a 6-bit immediate. With 8 registers, how many distinct opcodes are possible?", ans: 16, why: "Registers 3 bits each → 6 bits; 16 − 6 − 6 = 4 opcode bits → 16." },
    { type: "mcq", q: "Which of these is NOT part of an instruction set architecture?", opts: ["Instruction formats", "Number of general-purpose registers", "Addressing modes supported", "Number of pipeline stages"], ans: 3, why: "Pipeline depth changes speed, not what a program computes." },
    { type: "nat", q: "40% of instructions have CPI 1, 40% CPI 2 and 20% CPI 4. Average CPI?", ans: 2, why: "0.4 + 0.8 + 0.8 = 2.0." },
    { type: "nat", q: "5 × 10<sup>9</sup> instructions, CPI 2, clock 2.5 GHz. Execution time in seconds?", ans: 4, why: "5×10<sup>9</sup> × 2 / 2.5×10<sup>9</sup> = 4." },
    { type: "mcq", q: "A 0-address ADD instruction takes its operands from:", opts: ["The accumulator", "Two registers named in the instruction", "The top of a stack", "Memory addresses following the opcode"], ans: 2, why: "Stack machines pop the operands and push the result." },
    { type: "msq", q: "Which are typical RISC features?", opts: ["Fixed-length instructions", "Load/store architecture", "Many complex addressing modes", "Large register file"], ans: [0, 1, 3], why: "RISC keeps addressing modes few and simple." },
  ],
});
