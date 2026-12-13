TOPICS.push({
  id: "coa-alu", subject: "coa",
  name: "ALU and number representation",
  short: "ALU and numbers",
  color: "amber",
  what: "How integers and real numbers are stored in bits, how the ALU adds, subtracts and multiplies them, when results overflow, and how to read IEEE 754 floating point by hand.",

  idea: `<div class="two"><div class="idea">
    <p>A register is a row of n switches; it can hold only 2<sup>n</sup> patterns. Every number format is just an agreement on which value each pattern means.</p>
    <p><b>Two's complement</b> arranges the patterns on a circle so that ordinary binary addition gives the right signed answer: counting up from 0111 (7) wraps to 1000 (−8). Overflow is falling off the edge of that circle.</p>
    <p><b>Floating point</b> stores a number like scientific notation in base 2: a sign, an exponent saying where the binary point goes, and a fraction holding the significant digits. It trades exactness for an enormous range.</p>
  </div><div>
    <div class="f">n-bit two's complement: −2^(n−1) … 2^(n−1) − 1
IEEE single: (−1)^s × 1.f × 2^(e − 127)
              1 bit | 8 bits | 23 bits</div>
    <div class="analogy">The number-representation topic is listed under Digital Logic in the GATE syllabus, but nearly every floating-point and overflow question sits next to COA questions, so it is taught here.</div>
  </div></div>`,

  deep: [
    { name: "Unsigned and the three signed representations",
      what: `<ul><li><b>Unsigned</b>: plain binary, 0 … 2<sup>n</sup> − 1.</li><li><b>Sign-magnitude</b>: first bit is the sign, the rest the size. −(2<sup>n−1</sup> − 1) … 2<sup>n−1</sup> − 1, two zeros.</li><li><b>One's complement</b>: negate by flipping every bit. Same range, two zeros (0000 and 1111).</li><li><b>Two's complement</b>: negate by flipping every bit and adding 1. −2<sup>n−1</sup> … 2<sup>n−1</sup> − 1, one zero.</li></ul>`,
      why: "Hardware needs negative numbers, and the choice of encoding decides how simple the adder can be and how many values fit.",
      how: "Reading a two's complement pattern: the MSB has weight −2<sup>n−1</sup>, the rest their usual positive weights. 11010 = −16 + 8 + 2 = −6. Negating: 00110 → flip 11001 → +1 → 11010.",
      when: "The asymmetric range matters: in 4 bits the most negative value is −8 but +8 does not exist, so negating −8 overflows. Check representability before answering \"which operation overflows\"." },
    { name: "Why two's complement wins, and sign extension",
      what: "Two's complement is used by essentially every modern processor for signed integers.",
      why: "Addition and subtraction use the same unsigned adder for signed and unsigned numbers; there is a single zero; subtraction is \"add the negation\" (invert B and set carry-in to 1).",
      how: "To widen a two's complement number to more bits, copy the sign bit into the new positions (<b>sign extension</b>): 1010 (−6) in 8 bits is 1111 1010. Zero extension (fill with 0) is for unsigned values.",
      when: "Immediates in instructions are sign-extended before use, which is why a 16-bit immediate field gives −32,768 to 32,767." },
    { name: "Addition, subtraction, carry and overflow",
      what: "<b>Carry out</b>: the unsigned result does not fit in n bits. <b>Overflow</b>: the signed (two's complement) result does not fit in n bits. They are different flags.",
      why: "The same bits mean different things to signed and unsigned code, so the ALU reports both and lets the program decide which to check.",
      how: `<p>Signed overflow happens only when adding two numbers of the <b>same sign</b> gives a result of the <b>opposite sign</b>. Equivalently, the carry into the MSB differs from the carry out of the MSB.</p><p>Subtraction A − B overflows when A and B have different signs and the result's sign differs from A's.</p>`,
      when: "Adding numbers of opposite signs can never overflow. Quick check: compute the true decimal answer and see whether it lies in the range; that is what GATE options test.",
      f: "overflow = (Aₙ₋₁ = Bₙ₋₁) and (Sₙ₋₁ ≠ Aₙ₋₁)\n         = c_in(MSB) XOR c_out(MSB)",
      gate: ["2022-q18", "2024-cs1-q13"] },
    { name: "Fast addition: ripple carry vs carry lookahead",
      what: "A <b>ripple-carry adder</b> chains n full adders, each waiting for the carry from the previous one. A <b>carry-lookahead adder</b> computes all carries directly from generate and propagate signals.",
      why: "The ripple adder's delay grows linearly with n, which limits the clock. Lookahead removes the chain.",
      how: "For each bit: generate G<sub>i</sub> = A<sub>i</sub>B<sub>i</sub>, propagate P<sub>i</sub> = A<sub>i</sub> ⊕ B<sub>i</sub>. Then C<sub>i+1</sub> = G<sub>i</sub> + P<sub>i</sub>C<sub>i</sub>, expanded so every carry is a two-level AND-OR of the inputs and C<sub>0</sub>.",
      when: "Ripple: delay O(n), cheap. Full lookahead: constant gate levels but fan-in grows with n, so real adders use blocks of 4 bits with lookahead between blocks (delay O(log n)).",
      f: "ripple delay ≈ n × (carry delay of one full adder)\nCᵢ₊₁ = Gᵢ + Pᵢ·Cᵢ" },
    { name: "Multiplication and Booth's algorithm",
      what: "<b>Shift-and-add</b>: for each 1 bit of the multiplier, add the shifted multiplicand. <b>Booth's algorithm</b> multiplies two's complement numbers by looking at pairs of multiplier bits (Q<sub>i</sub>, Q<sub>i−1</sub>) with Q<sub>−1</sub> = 0.",
      why: "Plain shift-and-add does not handle negative multipliers directly and does one add per 1 bit. Booth handles signs correctly and replaces a run of 1s with one subtraction and one addition (since 0111 = 1000 − 0001).",
      how: `<ul><li>(1, 0): start of a run of 1s → subtract multiplicand.</li><li>(0, 1): end of a run → add multiplicand.</li><li>(0, 0) or (1, 1): no operation.</li><li>Then arithmetic-shift right the accumulator and multiplier pair; repeat n times.</li></ul>`,
      when: "To count operations, count the places where adjacent multiplier bits differ, after appending a 0 on the right. Alternating patterns like 0101… are Booth's worst case (an operation every step); long runs are its best case. The multiplicand does not affect the count.",
      gate: ["2025-cs2-q32"] },
    { name: "Division",
      what: "<b>Restoring division</b>: subtract the divisor from the partial remainder; if the result is negative, add it back (restore) and put 0 in the quotient, else put 1. <b>Non-restoring</b> skips the restore by adding in the next step instead.",
      why: "Division is repeated subtraction, done one quotient bit per step like long division.",
      how: "Each step: shift the remainder and quotient left, subtract (or add) the divisor, set the quotient bit from the sign of the result. n steps for an n-bit quotient.",
      when: "Non-restoring needs at most one operation per step (no restore), so it is faster; it may need one final correction of the remainder. Division is far slower than addition in every ALU." },
    { name: "Floating point: the idea",
      what: "A real number is stored as sign, exponent and significand: value = (−1)<sup>s</sup> × significand × 2<sup>exponent</sup>.",
      why: "Fixed-point numbers cannot cover both very small and very large values in 32 bits. Floating point spends some bits on the exponent to get huge range with roughly constant relative precision.",
      how: "Numbers are <b>normalised</b> so the significand is 1.xxxx in binary; the leading 1 is then always there, so it is not stored (the <b>hidden bit</b>), giving one free bit of precision.",
      when: "Precision is relative: spacing between representable numbers doubles with every power of 2. Most decimal fractions (0.1) cannot be represented exactly." },
    { name: "IEEE 754 single and double precision",
      what: "Single: 1 sign bit, 8 exponent bits (bias 127), 23 fraction bits. Double: 1, 11 (bias 1023), 52.",
      why: "A common standard makes results identical across machines and defines rounding and special cases precisely.",
      how: `<ol><li>Write the 32 bits from the hex.</li><li>s = first bit; e = next 8 bits as unsigned; f = last 23 bits.</li><li>If 1 ≤ e ≤ 254: value = (−1)<sup>s</sup> × 1.f × 2<sup>e − 127</sup>.</li></ol><p>Shortcut: 0x41400000 → 0 10000010 100… → e = 130, 1.1<sub>2</sub> = 1.5 → 1.5 × 2<sup>3</sup> = 12.</p>`,
      when: "Multiplying by a power of two only changes the exponent field: −16 × Q keeps Q's fraction, adds 4 to the exponent and sets the sign. Spotting that saves a lot of arithmetic in GATE options.",
      f: "single: (−1)^s × 1.f × 2^(e − 127)    double: (−1)^s × 1.f × 2^(e − 1023)",
      gate: ["2022-q41", "2023-q45", "2025-cs2-q49"] },
    { name: "Special values: zero, denormals, infinity, NaN",
      what: `<ul><li>e = 0, f = 0: ±0.</li><li>e = 0, f ≠ 0: <b>denormal</b> (subnormal): value = (−1)<sup>s</sup> × 0.f × 2<sup>−126</sup>, no hidden 1.</li><li>e = 255, f = 0: ±∞.</li><li>e = 255, f ≠ 0: <b>NaN</b> (not a number).</li></ul>`,
      why: "They make arithmetic total: overflow gives infinity instead of a crash, 0/0 gives NaN, and denormals let values shrink gradually to zero instead of jumping (gradual underflow).",
      how: "Largest finite single: e = 254, f all 1s: (2 − 2<sup>−23</sup>) × 2<sup>127</sup> ≈ 3.4 × 10<sup>38</sup>. Smallest normal: 2<sup>−126</sup>. Smallest denormal: 2<sup>−149</sup>.",
      when: "An all-ones exponent is never an ordinary large number: if asked for the largest value among options, a pattern with e = 1111 1111 and non-zero fraction is NaN, so the answer is e = 1111 1110 with the largest fraction.",
      gate: ["2024-cs2-q14"] },
    { name: "Floating-point arithmetic",
      what: "How the hardware adds and multiplies floating-point numbers.",
      why: "Explains rounding errors, why floating addition is not associative, and the order of steps asked in theory questions.",
      how: `<p><b>Add/subtract</b>: (1) compare exponents and shift the smaller number's significand right to align; (2) add or subtract significands; (3) normalise (shift and adjust the exponent); (4) round; check overflow/underflow.</p><p><b>Multiply</b>: XOR the signs, add the exponents and subtract one bias, multiply significands, normalise, round.</p>`,
      when: "Aligning can shift bits off the end, so (a + b) + c may differ from a + (b + c). Adding a tiny number to a huge one can leave the huge one unchanged." },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">Signed integers and overflow</h3>
      <div class="row"><label for="nb-n">Bits</label><input id="nb-n" type="number" min="2" max="16" value="4"><label for="nb-v">Value</label><input id="nb-v" type="number" value="-5"></div>
      <div class="stats" id="nb-out"></div>
      <div class="row"><label for="nb-a">A (bits)</label><input id="nb-a" value="0110" style="width:9em"><label for="nb-op">Op</label><select id="nb-op"><option value="+">A + B</option><option value="-">A − B</option></select><label for="nb-b">B (bits)</label><input id="nb-b" value="0011" style="width:9em"></div>
      <div class="stats" id="nb-sum"></div>
      <h3>IEEE 754 single precision</h3>
      <div class="row"><label for="fp-h">Hex</label><input id="fp-h" value="0xC0A00000" style="width:10em"><span class="mute">or</span><label for="fp-d">Decimal</label><input id="fp-d" type="number" step="any" style="width:10em"><button id="fp-enc">Encode</button></div>
      <div id="fp-bits" class="mono" style="margin:12px 0;font-size:18px;overflow-wrap:anywhere"></div>
      <div class="stats" id="fp-out"></div>
      <h3>Booth's algorithm: operations for a multiplier</h3>
      <div class="row"><label for="bo-q">Multiplier Q (bits)</label><input id="bo-q" value="0110 1101" style="width:16em"></div>
      <div class="stats" id="bo-out"></div>
      <div class="scroll" id="bo-steps"></div>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const clean = (s) => s.replace(/[^01]/g, "");
      const ints = () => {
        const n = Math.min(16, Math.max(2, +g("#nb-n").value || 4)), v = Math.round(+g("#nb-v").value || 0);
        const r = COA.reps(v, n), [lo, hi] = COA.range(n);
        g("#nb-out").innerHTML = `<div><span>Sign-magnitude</span><b class="big mono">${r.sm ?? "—"}</b></div><div><span>One's complement</span><b class="big mono">${r.oc ?? "—"}</b></div><div><span>Two's complement</span><b class="big mono">${r.tc ?? "—"}</b></div><div><span>Two's complement range</span><b class="big">${lo} … ${hi}</b></div>`;
        let a = clean(g("#nb-a").value), b = clean(g("#nb-b").value);
        const w = Math.max(a.length, b.length, 2);
        a = a.padStart(w, a[0] || "0"); b = b.padStart(w, b[0] || "0");
        if (g("#nb-op").value === "-") b = COA.toBits(-COA.fromBits(b), w);
        const s = COA.addOverflow(a, b, w), [l2, h2] = COA.range(w);
        g("#nb-sum").innerHTML = `<div><span>A, B (signed)</span><b class="big">${COA.fromBits(a)}, ${COA.fromBits(clean(g("#nb-b").value).padStart(w, clean(g("#nb-b").value)[0] || "0"))}</b></div><div><span>Result bits</span><b class="big mono">${s.sum}</b><div class="small mute">reads as ${COA.fromBits(s.sum)}; true answer ${s.exact}</div></div><div><span>Carry out</span><b class="big">${s.carry}</b></div><div><span>Signed overflow</span><b class="big ${s.ov ? "badline" : "okline"}">${s.ov ? "Yes" : "No"}</b><div class="small mute">range ${l2} … ${h2}</div></div>`;
      };
      const showFp = (d) => {
        g("#fp-bits").innerHTML = `<span style="color:var(--red)">${d.bits[0]}</span> <span style="color:var(--blue)">${d.bits.slice(1, 9)}</span> <span style="color:var(--green)">${d.bits.slice(9).replace(/(.{4})/g, "$1 ")}</span>`;
        g("#fp-out").innerHTML = `<div><span>Hex</span><b class="big mono">${d.hex}</b></div><div><span>Sign</span><b class="big">${d.s ? "−" : "+"}</b></div><div><span>Exponent field</span><b class="big">${d.e}</b><div class="small mute">${d.kind === "normal" ? "2^(" + d.e + " − 127) = 2^" + d.unbiased : d.kind}</div></div><div><span>Significand</span><b class="big">${d.kind === "normal" ? "1." : d.kind === "denormal" ? "0." : ""}${d.kind === "normal" || d.kind === "denormal" ? (parseInt(d.f, 2) / 2 ** 23).toString().replace(/^0\./, "").slice(0, 10) || "0" : "—"}</b></div><div><span>Value</span><b class="big">${Number.isNaN(d.value) ? "NaN" : d.value}</b><div class="small mute">${d.kind}</div></div>`;
      };
      const fromHex = () => { const h = g("#fp-h").value.replace(/[^0-9a-f]/gi, ""); if (h) showFp(COA.decode(h)); };
      g("#fp-enc").addEventListener("click", () => { const v = parseFloat(g("#fp-d").value); if (Number.isNaN(v)) return; const d = COA.encode(v); g("#fp-h").value = d.hex; showFp(d); });
      const booth = () => {
        const q = clean(g("#bo-q").value); if (!q) return;
        const r = COA.booth(q);
        g("#bo-out").innerHTML = `<div><span>Subtractions</span><b class="big">${r.subs}</b></div><div><span>Additions</span><b class="big">${r.adds}</b></div><div><span>Total add/sub</span><b class="big">${r.adds + r.subs}</b></div><div><span>Plain shift-and-add would add</span><b class="big">${(q.match(/1/g) || []).length}</b><div class="small mute">one per 1 bit (unsigned view)</div></div>`;
        g("#bo-steps").innerHTML = `<div class="frames">${r.ops.map((o) => `<div class="col"><div class="ref">i=${o.bit}</div><div class="cell mono">${o.pair}</div><div class="m ${o.op === "sub" ? "miss" : o.op === "add" ? "hit" : ""}">${o.op === "shift" ? "–" : o.op}</div></div>`).join("")}</div><p class="small mute">Each column is the pair (Qᵢ, Qᵢ₋₁), from the least significant bit; Q₋₁ = 0.</p>`;
      };
      root.querySelectorAll("#nb-n,#nb-v,#nb-a,#nb-b,#nb-op").forEach((el) => el.addEventListener("input", ints));
      g("#fp-h").addEventListener("input", fromHex);
      g("#bo-q").addEventListener("input", booth);
      ints(); fromHex(); booth();
    },
  },

  examples: [
    { title: "Does it overflow?", q: "In 4-bit two's complement, compute 0110 + 0011 and say whether it overflows.",
      steps: ["0110 = 6, 0011 = 3. True sum 9.", "Binary sum 1001, which reads as −7.", "Both operands are positive and the result's sign bit is 1: overflow. (9 is outside −8 … 7.)"], ans: "Overflow. This is the default in the integer tool." },
    { title: "Decode an IEEE 754 value", q: "What decimal value is 0xC0A00000 in IEEE 754 single precision?",
      steps: ["Bits: 1100 0000 1010 0000 …", "Sign 1 (negative). Exponent 1000 0001 = 129, so 2<sup>129 − 127</sup> = 2<sup>2</sup>.", "Fraction 0100…: significand 1.01<sub>2</sub> = 1.25.", "−1.25 × 4."], ans: "−5" },
    { title: "Encode a value", q: "Write −0.75 in IEEE 754 single precision (hex).",
      steps: ["0.75 = 0.11<sub>2</sub> = 1.1<sub>2</sub> × 2<sup>−1</sup>.", "Sign 1. Exponent −1 + 127 = 126 = 0111 1110. Fraction 1000…0.", "1 01111110 1000…0 = 1011 1111 0100 0000 …"], ans: "0xBF400000" },
    { title: "Counting Booth operations", q: "How many additions and subtractions does Booth's algorithm perform for the 8-bit multiplier 0110 1101?",
      steps: ["Append Q<sub>−1</sub> = 0: 0110 1101 | 0.", "Scan pairs from the right: 10 sub, 01 add, 10 sub, 11 –, 01 add, 10 sub, 11 –, 01 add.", "3 subtractions and 3 additions."], ans: "6 (the Booth tool's default)." },
  ],

  traps: [
    ["Carry is not overflow", "1111 + 0001 = 0000 with carry out 1: no signed overflow (−1 + 1 = 0)."],
    ["Asymmetric range", "n-bit two's complement goes to −2<sup>n−1</sup> but only +2<sup>n−1</sup> − 1. A − B can overflow even when A + B does not."],
    ["Bias", "Subtract 127 (single) or 1023 (double) from the stored exponent, and don't forget the hidden 1."],
    ["All-ones exponent", "e = 255 is infinity or NaN, never a large ordinary number."],
    ["Booth counts transitions", "Count 0→1 and 1→0 changes in the multiplier with a 0 appended on the right; ignore the multiplicand."],
    ["Sign extension", "Widen a negative two's complement number by copying 1s, not 0s."],
  ],

  quiz: [
    { type: "nat", q: "Smallest value representable in 8-bit two's complement?", ans: -128, why: "−2<sup>7</sup>." },
    { type: "mcq", q: "Which 4-bit two's complement addition overflows?", opts: ["0111 + 1001", "0111 + 0001", "1000 + 0111", "1110 + 1111"], ans: 1, why: "7 + 1 = 8 is outside −8 … 7. The others mix signs or stay in range (−2 + −1 = −3)." },
    { type: "nat", q: "Decimal value of the IEEE 754 single-precision number 0x41200000?", ans: 10, why: "Exponent 130 → 2<sup>3</sup>; significand 1.01<sub>2</sub> = 1.25; 1.25 × 8 = 10." },
    { type: "nat", q: "Stored (biased) exponent field of 1.0 in single precision?", ans: 127, why: "1.0 = 1.0 × 2<sup>0</sup>; 0 + 127." },
    { type: "mcq", q: "An IEEE 754 pattern with exponent all 1s and a non-zero fraction is:", opts: ["The largest finite number", "Infinity", "NaN", "A denormal"], ans: 2, why: "All-ones exponent with zero fraction is infinity; non-zero fraction is NaN." },
    { type: "nat", q: "How many additions plus subtractions does Booth's algorithm perform for the 4-bit multiplier 0101?", ans: 4, why: "0101|0 has transitions at every position: sub, add, sub, add." },
  ],
});
