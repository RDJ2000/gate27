TOPICS.push({
  id: "coa-addr", subject: "coa",
  name: "Addressing modes",
  short: "Addressing",
  color: "blue",
  what: "The ways an instruction can say where its operand is: in the instruction, in a register, at an address, at an address stored somewhere else, or at an offset from a register.",

  idea: `<div class="two"><div class="idea">
    <p>An instruction's operand field is like a note telling you where to find a parcel. It may <b>be</b> the parcel (immediate), name a <b>shelf in your desk</b> (register), give a <b>street address</b> (direct), give the address of a <b>slip that holds the real address</b> (indirect), or say <b>\"third door after the post office\"</b> (base or PC plus an offset).</p>
    <p>The address the CPU finally reads the operand from is the <b>effective address</b> (EA). Each mode is just a different recipe for computing the EA, trading instruction size, flexibility and the number of memory accesses.</p>
  </div><div>
    <div class="f">immediate         operand = A
direct            EA = A
indirect          EA = M[A]
register          operand = R
register indirect EA = R
indexed / based   EA = A + R
PC-relative       EA = PC + A</div>
    <div class="analogy">A = the address/constant field in the instruction, R = a register's contents, M[x] = memory at x.</div>
  </div></div>`,

  deep: [
    { name: "Why there are many addressing modes",
      what: "An addressing mode is the rule that turns the bits of an operand field into the operand itself or into its effective address.",
      why: "Programs use data in different ways: constants, local variables, array elements, pointers, jump targets. Giving each a natural mode makes code shorter, faster and relocatable, and lets a small field reach a large memory.",
      how: "The mode is encoded either in a separate mode field of the instruction or implied by the opcode. The control unit reads the mode, computes the EA (possibly with extra memory reads), then fetches the operand.",
      when: "More modes mean more flexible but more complex decoding (CISC); RISC machines keep a few (register, immediate, base + displacement, PC-relative)." },
    { name: "Immediate",
      what: "The operand value is inside the instruction: <code>ADD R1, #25</code>.",
      why: "Constants are extremely common (loop increments, initial values, masks); fetching them from memory would waste an access.",
      how: "The immediate field is sign-extended (or zero-extended) to the register width and fed straight to the ALU. No memory access beyond fetching the instruction.",
      when: "Limited by the field width: a 16-bit immediate covers −32,768 to 32,767. Larger constants need two instructions (load upper, add lower) or a memory load.",
      gate: ["2025-cs1-q37"] },
    { name: "Register and register indirect",
      what: "<b>Register</b>: the operand is in a register (<code>ADD R1, R2</code>). <b>Register indirect</b>: a register holds the operand's address (<code>LOAD R1, (R2)</code>, EA = R2).",
      why: "Registers are the fastest storage, and a register field needs only a few bits. Register indirect is how pointers are followed: the address is computed at run time.",
      how: "Register mode: no memory access. Register indirect: one memory access to read the operand at EA = R.",
      when: "Register indirect is the natural mode for <code>*p</code> when p is in a register, and for walking an array by incrementing the pointer register." },
    { name: "Direct and indirect (memory)",
      what: "<b>Direct (absolute)</b>: the address field is the EA (<code>LOAD R1, 3000</code>). <b>Memory indirect</b>: the address field points to a word that holds the EA (EA = M[A]).",
      why: "Direct is simple for global variables at fixed addresses. Indirect lets a short field reach any address and supports pointers stored in memory.",
      how: "Direct: 1 memory access for the operand. Indirect: 2 (read the pointer, then the operand). Multi-level indirection keeps following until a flag bit says stop.",
      when: "The address field limits direct mode's reach (a 16-bit field reaches 64 KB). Indirect costs an extra access every time, which is why RISC machines dropped it." },
    { name: "Displacement: indexed, base-register and PC-relative",
      what: "EA = a register + a constant from the instruction. <b>Indexed</b>: constant = array base, register = index. <b>Base-register</b>: register = base of a region (stack frame, record), constant = offset. <b>PC-relative</b>: register = PC, constant = signed offset.",
      why: "One mechanism covers arrays, structures, stack variables and jumps. PC-relative branches keep working wherever the code is loaded (<b>position-independent code</b>), and need only a small offset since most branches are short.",
      how: "Add the register and the (sign-extended) displacement in an adder, then one memory access. For PC-relative, PC already points to the next instruction, so offset = target − (address of branch + its length).",
      when: "Indexed for <code>a[i]</code>, base + offset for locals (<code>8(SP)</code>) and struct fields, PC-relative for branches and position-independent data. A load like <code>lw r5, 0(r4)</code> is base + displacement with displacement 0.",
      f: "PC-relative offset = target − (branch address + instruction length)",
      gate: ["2023-q41"] },
    { name: "Auto-increment, auto-decrement and stack",
      what: "Register indirect that also updates the register: <b>auto-increment</b> <code>(R)+</code> uses R then adds the operand size; <b>auto-decrement</b> <code>−(R)</code> subtracts first, then uses R.",
      why: "Stepping through an array or pushing and popping a stack takes one instruction instead of two.",
      how: "A stack growing downward pushes with −(SP) and pops with (SP)+. Stack (implied) addressing in 0-address machines takes operands from the top of the stack without naming them.",
      when: "Note the order: post-increment uses the old value, pre-decrement uses the new value. Count the register update when a question asks for register contents after execution." },
    { name: "Matching modes to program constructs",
      what: "Which mode a compiler uses for which piece of source code.",
      why: "Questions often describe a construct and ask for the mode, or give assembly and ask what it computes.",
      how: `<ul><li>Constant <code>x + 5</code>: immediate.</li><li>Local variable: base (frame pointer) + displacement.</li><li>Global variable: direct (or PC-relative).</li><li><code>a[i]</code>: indexed (base address + i × element size).</li><li><code>*p</code>: register indirect.</li><li><code>p-&gt;field</code>: base + displacement.</li><li>if/loop branches: PC-relative.</li><li>Relocatable code: PC-relative or base-register, never absolute.</li></ul>`,
      when: "Element size matters: <code>a[i]</code> of 4-byte ints needs i × 4, often done with a shift by 2 or by stepping the pointer by 4 each iteration." },
    { name: "Counting memory accesses",
      what: "How many times memory is read or written to execute one instruction.",
      why: "Each access costs time, so this is how modes are compared, and a common NAT question.",
      how: "Add: instruction fetch (one per instruction word), any accesses to compute the EA (one per level of memory indirection), reading the operand, writing a memory result.",
      when: "Read whether the question counts the instruction fetch. Operand accesses only: immediate 0, register 0, direct 1, register indirect 1, displacement 1, memory indirect 2." },
  ],

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="am-a">Address / constant field A</label><input id="am-a" type="number" value="300">
        <label for="am-r">Register R</label><input id="am-r" type="number" value="200">
        <label for="am-pc">PC (next instruction)</label><input id="am-pc" type="number" value="1000"></div>
      <div class="row" style="margin-top:8px"><label for="am-mem">Memory (address:value, …)</label><input id="am-mem" value="300:500, 500:42, 200:999, 999:7, 1300:64" style="flex:1 1 20em"></div>
      <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Mode</th><th>Notation</th><th>Effective address</th><th>Operand</th><th>Memory reads for operand</th></tr></thead><tbody id="am-out"></tbody></table></div>
      <p class="mute small">Sample values. Unlisted memory reads as 0. Auto-increment uses R and then adds 1 (one-word operands).</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const run = () => {
        const A = +g("#am-a").value, R = +g("#am-r").value, PC = +g("#am-pc").value;
        const M = {};
        g("#am-mem").value.split(",").forEach((p) => { const [a, v] = p.split(":").map((x) => +x.trim()); if (Number.isFinite(a) && Number.isFinite(v)) M[a] = v; });
        const m = (a) => M[a] ?? 0;
        const rows = [
          ["Immediate", "#A", "–", A, 0],
          ["Register", "R", "–", R, 0],
          ["Direct", "A", A, m(A), 1],
          ["Memory indirect", "@A", `M[${A}] = ${m(A)}`, m(m(A)), 2],
          ["Register indirect", "(R)", R, m(R), 1],
          ["Indexed / based", "A(R)", `${A} + ${R} = ${A + R}`, m(A + R), 1],
          ["PC-relative", "A(PC)", `${PC} + ${A} = ${PC + A}`, m(PC + A), 1],
          ["Auto-increment", "(R)+", `${R}, then R = ${R + 1}`, m(R), 1],
          ["Auto-decrement", "−(R)", `R = ${R - 1}, EA ${R - 1}`, m(R - 1), 1],
        ];
        g("#am-out").innerHTML = rows.map((r) => `<tr><td><b>${r[0]}</b></td><td class="mono">${r[1]}</td><td>${r[2]}</td><td><b>${r[3]}</b></td><td>${r[4]}</td></tr>`).join("");
      };
      root.querySelectorAll("input").forEach((el) => el.addEventListener("input", run));
      run();
    },
  },

  examples: [
    { title: "Effective address in every mode", q: "A = 300, R = 200, PC = 1000. Memory: M[300] = 500, M[500] = 42, M[200] = 999, M[1300] = 64. Find the operand in direct, indirect, register indirect, indexed and PC-relative modes.",
      steps: ["Direct: EA = 300, operand M[300] = 500.", "Indirect: EA = M[300] = 500, operand M[500] = 42.", "Register indirect: EA = 200, operand M[200] = 999.", "Indexed: EA = 300 + 200 = 500, operand 42.", "PC-relative: EA = 1000 + 300 = 1300, operand 64."], ans: "500, 42, 999, 42, 64. The calculator above shows the same table." },
    { title: "Computing a PC-relative offset", q: "A 4-byte branch instruction is at address 2000 and must jump to 1960. What offset goes in the instruction (byte-addressed, PC-relative)?",
      steps: ["When the branch executes, PC already holds 2000 + 4 = 2004.", "Offset = 1960 − 2004."], ans: "−44" },
    { title: "Memory accesses for an indirect instruction", q: "A two-word instruction <code>ADD R1, @A</code> (memory indirect) adds the operand to R1. How many memory accesses does it need in total?",
      steps: ["Fetch the instruction: 2 accesses (two words).", "Read M[A] to get the effective address: 1.", "Read the operand: 1. The result goes to a register, so no write."], ans: "4" },
  ],

  traps: [
    ["Operand vs effective address", "In immediate mode there is no EA; in direct mode the EA is A and the operand is M[A]. Read which one is asked."],
    ["PC has moved on", "PC-relative uses the address of the next instruction, not the branch itself."],
    ["Indirect costs two reads", "One for the pointer, one for the operand, on top of the instruction fetch."],
    ["Pre vs post", "Auto-decrement changes R before using it; auto-increment after."],
    ["Element size", "Indexing an int array by i needs i × 4 bytes on a byte-addressable machine."],
    ["Count instruction words", "A two-word instruction costs two fetch accesses."],
  ],

  quiz: [
    { type: "mcq", q: "Accessing <code>a[i]</code>, where the base address of a is in the instruction and i (scaled) is in a register, uses:", opts: ["Register indirect", "Indexed", "Immediate", "Memory indirect"], ans: 1, why: "EA = constant base + register index." },
    { type: "mcq", q: "Position-independent code relies mainly on:", opts: ["Direct addressing", "PC-relative addressing", "Immediate addressing", "Memory indirect addressing"], ans: 1, why: "Targets are offsets from the current PC, so the code works at any load address." },
    { type: "nat", q: "How many memory accesses does memory indirect mode need to obtain its operand (not counting the instruction fetch)?", ans: 2, why: "Read the pointer, then the operand." },
    { type: "nat", q: "A 4-byte instruction at byte address 1000 uses PC-relative addressing with offset 20. Effective address?", ans: 1024, why: "PC = 1004 during execution; 1004 + 20 = 1024." },
    { type: "mcq", q: "Dereferencing a pointer held in a register (<code>*p</code>) uses:", opts: ["Register mode", "Register indirect", "Direct", "PC-relative"], ans: 1, why: "The register holds the address of the operand." },
    { type: "msq", q: "In which modes is no memory access needed to obtain the operand (beyond the instruction fetch)?", opts: ["Immediate", "Register", "Direct", "Register indirect"], ans: [0, 1], why: "The operand is in the instruction or in a register." },
  ],
});
