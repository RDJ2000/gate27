TOPICS.push({
  id: "coa-cu", subject: "coa",
  name: "Data path and control unit",
  short: "Control unit",
  color: "green",
  what: "The registers, buses and ALU that move and transform data, the control signals that orchestrate each step, and the two ways to generate them: hardwired logic or a microprogram.",

  idea: `<div class="two"><div class="idea">
    <p>Think of the processor as a kitchen. The <b>data path</b> is the equipment and counters: registers to hold things, an ALU to work on them, buses to carry them around, multiplexers to choose which input goes where. On its own it does nothing.</p>
    <p>The <b>control unit</b> is the chef calling out every step: \"put PC on the bus, load MAR, start a memory read\". Each call is a set of <b>control signals</b> active for one clock cycle. Executing an instruction is a short script of such steps.</p>
    <p>The script can be built as fixed circuitry (<b>hardwired</b>: fast, hard to change) or stored as a tiny program in a control memory (<b>microprogrammed</b>: flexible, slower).</p>
  </div><div>
    <div class="f">fetch on a single-bus data path
T1: MAR ← PC, Read, Z ← PC + 1
T2: PC ← Z, wait for memory (MDR ← M[MAR])
T3: IR ← MDR</div>
    <div class="analogy">Every arrow above is a register transfer: some register drives the bus, another latches it, all within one cycle.</div>
  </div></div>`,

  deep: [
    { name: "Data path building blocks",
      what: `<ul><li><b>PC</b>: address of the next instruction. <b>IR</b>: the instruction being executed.</li><li><b>MAR</b>: address sent to memory. <b>MDR/MBR</b>: data to or from memory.</li><li><b>General-purpose registers</b>, <b>flags/status register</b>, temporary registers (Y, Z) that hold ALU inputs and outputs.</li><li><b>ALU</b>, <b>buses</b>, <b>multiplexers</b> choosing each unit's input.</li></ul>`,
      why: "Every instruction is carried out by moving values between these parts and through the ALU. Knowing them is the only way to reason about how many cycles an instruction takes or what a data path can do.",
      how: "Each register has an <em>in</em> signal (latch the bus at the clock edge) and an <em>out</em> signal (drive the bus). Multiplexers have select signals; the ALU has operation-select signals.",
      when: "What a data path can compute depends on what reaches the ALU. If each ALU input comes through a multiplexer choosing between a register and an immediate, it can do register–register, register–immediate and immediate–immediate operations.",
      gate: ["2025-cs1-q27"] },
    { name: "Single-bus vs multi-bus organisation",
      what: "In a <b>single-bus</b> data path all registers and the ALU share one internal bus; only one value can move per cycle. <b>Two-bus</b> and <b>three-bus</b> designs give the ALU separate input and output buses.",
      why: "It is a cost vs speed trade-off: fewer buses mean less wiring but more cycles per instruction.",
      how: "Single bus, R3 ← R1 + R2: T1: Y ← R1; T2: Z ← Y + R2 (R2 on the bus); T3: R3 ← Z. Three-bus: R1 and R2 on the two input buses, the result on the output bus, all in one cycle.",
      when: "Questions asking \"how many cycles\" for an instruction depend entirely on the bus organisation given. Draw one transfer per bus per cycle." },
    { name: "Register transfers and micro-operations",
      what: "A <b>micro-operation</b> is an elementary action done in one clock cycle: a register transfer (R1 ← R2), an ALU operation (Z ← Y + R2), a memory read or write, a shift.",
      why: "Instructions are too big for hardware to execute in one go; breaking them into micro-operations is what the control unit sequences.",
      how: "Register transfer language (RTL) writes them as destination ← source, with conditions (if Z = 1 then PC ← PC + offset). Micro-operations that use different resources can happen in the same cycle.",
      when: "Conflicts decide the minimum number of cycles: two transfers that need the same bus, or a read of a register being written in the same cycle, must be in different steps." },
    { name: "What the control unit does",
      what: "It produces, for every clock cycle, the set of control signals that makes the data path perform the right micro-operations, based on the opcode in IR, the current step, and status flags.",
      why: "The same data path executes every instruction; only the sequence of control signals changes.",
      how: "Inputs: IR (opcode, mode), a step counter or microprogram counter, condition flags, external signals (interrupts, memory ready). Outputs: register in/out enables, mux selects, ALU function, memory read/write.",
      when: "The cycle count of an instruction is the number of control steps; branches that depend on flags make control depend on data." },
    { name: "Hardwired control",
      what: "Control signals produced by combinational logic from the decoded opcode, a step counter (timing signals T1, T2, …) and the flags; effectively a finite state machine built in gates.",
      why: "Fastest possible: signals come out of a few gate levels, no memory lookup.",
      how: "A decoder turns the opcode into one line per instruction; another turns the step counter into T1…Tn. Each control signal is an OR of AND terms such as Zin = T1 + T6·ADD + T4·BR.",
      when: "Used by RISC processors (simple, regular instructions). Hard to design, verify and change for large instruction sets: any change means redesigning logic." },
    { name: "Microprogrammed control",
      what: "Control signals are stored as words (<b>microinstructions</b>) in a <b>control memory</b>. Each machine instruction is carried out by a short <b>microprogram</b>, a sequence of microinstructions.",
      why: "Turns control design into programming: complex instruction sets become manageable, bugs can be fixed by changing microcode, and one design can emulate other ISAs.",
      how: `<ol><li>The opcode maps to the starting address of its microroutine.</li><li>The <b>micro-PC</b> (μPC) addresses control memory; the microinstruction's control bits drive the data path for that cycle.</li><li>The next address comes from μPC + 1, a next-address field, or a branch on a condition (flags, end of routine → back to fetch).</li></ol>`,
      when: "Slower than hardwired (a control-memory read every cycle), typical of CISC. Size questions: control memory = number of microinstructions × microinstruction width." },
    { name: "Horizontal vs vertical microinstructions",
      what: "<b>Horizontal</b>: one bit per control signal. <b>Vertical</b>: mutually exclusive signals are grouped and each group is encoded in a few bits, decoded before use.",
      why: "Horizontal is fast and allows any combination of signals in parallel but makes control memory wide. Vertical saves a lot of control-memory width at the cost of decoders and less parallelism.",
      how: "A group of k mutually exclusive signals needs ⌈log<sub>2</sub>(k + 1)⌉ bits if \"none active\" must also be encodable (⌈log<sub>2</sub> k⌉ if one is always active). Add the sequencing fields: next address = ⌈log<sub>2</sub>(control memory words)⌉ bits, condition select = ⌈log<sub>2</sub>(number of conditions)⌉ bits.",
      when: "Read whether a group's \"no signal\" option counts. Horizontal width = number of signals; vertical width = Σ encoded group widths; both plus the same sequencing fields.",
      f: "horizontal width = signals + condition bits + next-address bits\nvertical group width = ⌈log2(k + 1)⌉ (with a 'none' code)\ncontrol memory = words × width" },
    { name: "Choosing hardwired or microprogrammed",
      what: "The design decision between the two control styles.",
      why: "It follows from the ISA: complex, irregular instructions favour microcode; simple, regular ones favour hardwired logic.",
      how: "Compare speed (hardwired wins), flexibility and design effort (microprogrammed wins), and cost of change (microcode can be patched).",
      when: "\"Fastest control\" → hardwired. \"Easy to add instructions / emulate another ISA / fix bugs after release\" → microprogrammed. Modern x86 uses both: hardwired decoding for common instructions, microcode for rare complex ones." },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Microinstruction width and control memory size</h3>
      <div class="row"><label for="mc-g">Mutually exclusive groups (signals per group)</label><input id="mc-g" value="8, 8, 8, 8, 8, 8" style="flex:1 1 14em"></div>
      <div class="row" style="margin-top:8px"><label for="mc-i">Independent signals</label><input id="mc-i" type="number" min="0" value="0">
        <label for="mc-c">Branch conditions</label><input id="mc-c" type="number" min="1" value="4">
        <label for="mc-w">Control memory words</label><input id="mc-w" type="number" min="2" value="256"></div>
      <div class="row" style="margin-top:8px"><label><input type="checkbox" id="mc-none" checked style="min-height:auto"> Each group also needs a \"no signal\" code</label></div>
      <div id="mc-bars"></div>
      <div class="stats" id="mc-out"></div>
      <p class="mute small">Sample control unit. Condition select uses ⌈log₂(conditions)⌉ bits; next address ⌈log₂(words)⌉ bits.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const cl = (x) => (x <= 1 ? 0 : Math.ceil(Math.log2(x)));
      const run = () => {
        const groups = g("#mc-g").value.split(/[\s,]+/).map(Number).filter((x) => x > 0);
        const ind = +g("#mc-i").value || 0, conds = +g("#mc-c").value || 1, words = +g("#mc-w").value || 2, none = g("#mc-none").checked;
        const signals = groups.reduce((s, x) => s + x, 0) + ind;
        const enc = groups.map((k) => cl(none ? k + 1 : k)), vctl = enc.reduce((s, x) => s + x, 0) + ind;
        const cb = cl(conds), ab = cl(words);
        const H = signals + cb + ab, V = vctl + cb + ab;
        const bar = (label, parts) => `<p class="small" style="margin:10px 0 2px"><b>${label}</b></p><div class="gantt" style="height:40px;margin:0">${parts.filter((p) => p[1] > 0).map((p) => `<div style="flex:${p[1]};background:${p[2]}">${p[1] >= 3 ? p[0] + " " + p[1] : p[1]}</div>`).join("")}</div>`;
        g("#mc-bars").innerHTML = bar(`Horizontal: ${H} bits`, [["control", signals, "#0a5cff"], ["cond", cb, "#7a3fd0"], ["next addr", ab, "#00a05a"]]) + bar(`Vertical: ${V} bits`, [...enc.map((b, i) => ["G" + (i + 1), b, i % 2 ? "#0a5cff" : "#3d7bff"]), ["indep", ind, "#0096a8"], ["cond", cb, "#7a3fd0"], ["next addr", ab, "#00a05a"]]);
        g("#mc-out").innerHTML = `<div><span>Control signals</span><b class="big">${signals}</b></div><div><span>Horizontal memory</span><b class="big">${(words * H).toLocaleString()} bits</b><div class="small mute">${words} × ${H}</div></div><div><span>Vertical memory</span><b class="big">${(words * V).toLocaleString()} bits</b><div class="small mute">${words} × ${V}</div></div><div><span>Saved by encoding</span><b class="big">${Math.round((1 - V / H) * 100)}%</b></div>`;
      };
      root.querySelectorAll("input").forEach((el) => el.addEventListener("input", run));
      run();
    },
  },

  examples: [
    { title: "Width of a microinstruction", q: "A control unit has 48 control signals in 6 groups of 8 mutually exclusive signals (a group may also have none active). Control memory has 256 words and the sequencer chooses among 4 branch conditions. Find the horizontal and vertical microinstruction widths.",
      steps: ["Sequencing fields: next address ⌈log<sub>2</sub> 256⌉ = 8 bits, condition select ⌈log<sub>2</sub> 4⌉ = 2 bits.", "Horizontal: 48 + 2 + 8 = 58 bits.", "Vertical: each group has 8 signals + none = 9 codes → 4 bits; 6 × 4 = 24; 24 + 2 + 8 = 34 bits."], ans: "58 bits horizontal, 34 bits vertical (the calculator's default)." },
    { title: "Instruction fetch on a single bus", q: "Why does fetching an instruction take three steps on a single-bus data path, and what happens in each?",
      steps: ["T1: PC goes on the bus into MAR, a memory read starts, and the ALU computes PC + 1 into Z (the bus carries PC to both).", "T2: Z goes on the bus into PC while memory finishes; MDR receives the word.", "T3: MDR goes on the bus into IR.", "Only one value can use the bus per cycle, so the three transfers MAR ← PC, PC ← Z and IR ← MDR need three cycles."], ans: "Three cycles, one bus transfer each." },
    { title: "Adding two registers on a single bus", q: "How many cycles does R3 ← R1 + R2 take on a single-bus data path with temporary registers Y (ALU input) and Z (ALU output)?",
      steps: ["T1: R1 out, Y in.", "T2: R2 out, ALU adds Y + bus, Z in.", "T3: Z out, R3 in."], ans: "3 cycles (1 cycle on a three-bus data path)." },
  ],

  traps: [
    ["One bus, one transfer", "On a single-bus data path only one register can drive the bus per cycle."],
    ["'None' code in vertical groups", "A group of 7 signals needs 3 bits if one is always active, but 3 bits also suffice with a none code (8 codes); 8 signals plus none need 4."],
    ["Sequencing fields", "Remember the next-address and condition fields when sizing microinstructions."],
    ["Hardwired is faster", "Microprogrammed control is chosen for flexibility, not speed."],
    ["MAR vs MDR", "MAR holds an address, MDR holds data. The PC never goes straight to memory without passing through MAR."],
    ["What reaches the ALU", "A data path can only do operations whose operands can be routed to the ALU through its multiplexers."],
  ],

  quiz: [
    { type: "mcq", q: "Which control unit design is faster?", opts: ["Hardwired", "Horizontal microprogrammed", "Vertical microprogrammed", "They are equally fast"], ans: 0, why: "Signals come straight from logic gates, with no control-memory access each cycle." },
    { type: "nat", q: "Three groups of 7 mutually exclusive control signals (a group may have none active). Bits needed for the encoded (vertical) control field?", ans: 9, why: "7 + none = 8 codes → 3 bits per group; 3 × 3 = 9." },
    { type: "nat", q: "Control memory has 1024 microinstructions. Bits in the next-address field?", ans: 10, why: "⌈log<sub>2</sub> 1024⌉ = 10." },
    { type: "mcq", q: "The memory address register (MAR) holds:", opts: ["The next instruction", "The address of the memory location being accessed", "Data read from memory", "The opcode"], ans: 1, why: "MDR holds the data; IR holds the instruction." },
    { type: "mcq", q: "Compared with horizontal microinstructions, vertical microinstructions are:", opts: ["Wider and more parallel", "Narrower, need decoders, and allow less parallelism", "Faster", "Identical except for the address field"], ans: 1, why: "Encoding groups saves width but limits each group to one active signal and adds decoding delay." },
    { type: "msq", q: "Advantages of microprogrammed control:", opts: ["Easier to modify and correct", "Suits large, complex instruction sets", "Fastest possible control", "Can emulate another instruction set"], ans: [0, 1, 3], why: "Speed is hardwired control's advantage." },
  ],
});
