TOPICS.push({
  id: "coa-io", subject: "coa",
  name: "I/O interface: interrupts and DMA",
  short: "I/O",
  color: "green",
  what: "How the CPU talks to devices: I/O ports and controllers, programmed I/O, interrupt-driven I/O, interrupt handling and priority, and DMA, with the overhead calculations GATE asks.",

  idea: `<div class="two"><div class="idea">
    <p>You are waiting for a parcel. You can keep opening the door to check (<b>polling</b>): simple, but you get nothing else done. You can let the courier ring the bell (<b>interrupt</b>): you work until the bell, then stop for each parcel. Or, for a truckload, you hand the courier a key and say \"put everything in the garage, ring once when done\" (<b>DMA</b>).</p>
    <p>Every I/O design question is about the same thing: how many CPU cycles are spent per byte moved, and how quickly the CPU reacts.</p>
  </div><div>
    <div class="f">CPU fraction for I/O = (events per second × cycles per event) / clock rate
polling:   events = polls per second
interrupt: events = transfers per second
DMA:       events = blocks per second</div>
    <div class="analogy">The same device can cost 40% of the CPU with polling and 0.1% with DMA; the calculator below shows it.</div>
  </div></div>`,

  deep: [
    { name: "I/O interfaces and device controllers",
      what: "An <b>I/O interface</b> (controller) sits between the system bus and a device. It exposes a few registers to the CPU: <b>data</b> (in/out), <b>status</b> (ready, busy, error) and <b>control</b> (commands, interrupt enable).",
      why: "Devices differ wildly from the CPU in speed, data format, word size and electrical signals. The controller hides that behind a uniform register interface and buffers data.",
      how: "The CPU writes a command to the control register, checks or waits for the status register, and reads or writes the data register; the controller drives the device itself.",
      when: "Everything else in this chapter is about how the CPU learns that the status has changed and who moves the data." },
    { name: "Memory-mapped vs isolated I/O",
      what: "<b>Memory-mapped</b>: device registers have addresses in the memory address space, accessed with ordinary load/store. <b>Isolated (port-mapped)</b>: a separate I/O address space with special IN/OUT instructions and an I/O control line.",
      why: "It decides how the ISA reaches devices.",
      how: "Memory-mapped: the address decoder routes some addresses to device registers instead of RAM. Isolated: the same address lines, plus a signal saying \"this is I/O\".",
      when: "Memory-mapped: any instruction and addressing mode works on devices, but some address space is used up and those addresses must not be cached. Isolated: full memory space for RAM, but only the special instructions can do I/O." },
    { name: "Programmed I/O (polling)",
      what: "The CPU repeatedly reads the device's status register in a loop until it shows ready, then transfers the data itself.",
      why: "Simplest possible scheme: no extra hardware.",
      how: "while (!(status &amp; READY)) ; data = DATA_REG; Each check costs a fixed time even when nothing has happened.",
      when: `<p>The CPU is busy the whole time it waits, so CPU utilisation is the <b>worst</b> of the three methods. Acceptable only for very fast devices or when the CPU has nothing else to do.</p><p>Cost per second = polls per second × time per poll (+ handling time for each item actually found). To avoid losing data, polls must be at least as frequent as data arrives.</p>`,
      f: "polling overhead = polls/s × poll time (+ items/s × handling time)",
      gate: ["2023-q34", "2024-cs1-q15"] },
    { name: "Interrupt-driven I/O",
      what: "The CPU starts an operation and continues other work; the controller raises an <b>interrupt</b> when it is ready, and the CPU runs an <b>interrupt service routine</b> (ISR) to transfer the data.",
      why: "No time is wasted checking a device that is not ready, so the CPU does useful work in between.",
      how: "Each event costs a fixed overhead: save state, find and run the ISR, restore state, return.",
      when: "Better than polling when events are infrequent compared with how often you would poll. For high-rate devices that interrupt per word, the per-interrupt overhead adds up, which is what DMA fixes.",
      f: "interrupt overhead = interrupts/s × time per interrupt",
      gate: ["2023-q34"] },
    { name: "How an interrupt is handled",
      what: "The exact hardware sequence on an interrupt request.",
      why: "It must be possible to resume the interrupted program exactly as it was.",
      how: `<ol><li>Finish the current instruction (interrupts are checked between instructions).</li><li>If interrupts are enabled, acknowledge the request.</li><li>Save the PC (and status) on the stack or in special registers.</li><li>Load the PC with the ISR's address and disable (or mask lower-priority) interrupts.</li><li>The ISR saves the registers it uses, services the device, restores them.</li><li>Return from interrupt restores PC and status.</li></ol><p><b>Vectored</b> interrupts: the device supplies a code that indexes a table of ISR addresses, so the CPU jumps straight to the right ISR. <b>Non-vectored</b>: one common handler polls the devices to find the source, which is slower.</p>`,
      when: "Order questions: finish the instruction, then save PC, then load the ISR address (saving after loading would lose the return address).",
      gate: ["2025-cs1-q11", "2024-cs1-q15"] },
    { name: "Interrupt priority",
      what: "Rules that decide which interrupt is served first when several are pending, and whether one ISR can be interrupted by another.",
      why: "Fast devices (disks, network) lose data if they wait behind slow ones (keyboard).",
      how: "<b>Daisy chaining</b>: the acknowledge signal passes from device to device; the first requesting device in the chain (nearest the CPU) captures it, so priority is physical position. <b>Priority encoder / interrupt controller</b>: requests are encoded and the highest one wins; a <b>mask</b> register disables chosen levels. With <b>nested</b> interrupts, an ISR re-enables higher-priority interrupts.",
      when: "Daisy chaining is cheap but devices far down the chain can starve; it also fixes priority by wiring." },
    { name: "Direct memory access (DMA)",
      what: "A <b>DMA controller</b> moves a whole block between a device and memory without the CPU touching each word, interrupting the CPU once when the block is done.",
      why: "For high-speed, bulk transfers (disk, network) an interrupt per word would swamp the CPU.",
      how: `<ol><li>The CPU programs the DMA controller: memory address, word count, direction, device.</li><li>The controller requests the bus (bus request), the CPU grants it (bus grant) and the controller transfers data.</li><li>It interrupts the CPU at the end.</li></ol><p>Modes: <b>burst</b> (holds the bus for the whole block: fastest transfer, CPU cannot use memory meanwhile); <b>cycle stealing</b> (takes one bus cycle at a time, interleaved with the CPU: slower transfer, CPU keeps running); <b>transparent</b> (uses only cycles the CPU is not using the bus).</p>`,
      when: "Best for bulk data: it gives the highest throughput. In burst mode the CPU stalls for memory during the burst, but still saves all the per-word instructions.",
      f: "cycle-stealing rate = clock × fraction of cycles stolen × bytes per stolen cycle",
      gate: ["2022-q17", "2024-cs2-q11", "2024-cs1-q15"] },
    { name: "Comparing the three by CPU cost",
      what: "Turning device speed and per-event costs into the fraction of CPU time spent on I/O.",
      why: "It is the quantitative reason the methods exist, and a common NAT question.",
      how: "For each method count events per second (polls, interrupts or DMA blocks), multiply by the cycles (or time) per event, and divide by the clock rate (or by one second).",
      when: "Polling cost depends on the poll rate, not the data rate; interrupt cost grows with the data rate; DMA cost grows with the number of blocks. Use whichever unit (cycles or seconds) the question gives, consistently." },
  ],

  sim: {
    html: `<div class="sim">
      <h3 style="margin-top:0">CPU time spent on one device</h3>
      <div class="row"><label for="io-r">Device rate (MB/s)</label><input id="io-r" type="number" step="any" value="4"><label for="io-w">Bytes per transfer</label><input id="io-w" type="number" value="4"><label for="io-f">CPU clock (MHz)</label><input id="io-f" type="number" value="1000"></div>
      <div class="row" style="margin-top:8px"><label for="io-p">Cycles per poll</label><input id="io-p" type="number" value="400"><label for="io-i">Cycles per interrupt</label><input id="io-i" type="number" value="500"><label for="io-b">DMA block (KB)</label><input id="io-b" type="number" value="8"><label for="io-d">Cycles per DMA block</label><input id="io-d" type="number" value="2000"></div>
      <div id="io-bars" style="margin-top:12px"></div>
      <h3>Cycle-stealing DMA rate</h3>
      <div class="row"><label for="cs2-f">Clock (MHz)</label><input id="cs2-f" type="number" step="any" value="50"><label for="cs2-p">Cycles stolen (%)</label><input id="cs2-p" type="number" step="any" value="5"><label for="cs2-b">Bytes per stolen cycle</label><input id="cs2-b" type="number" value="4"></div>
      <div class="stats" id="cs2-out"></div>
      <p class="mute small">Sample device. Polling is assumed to run exactly as often as transfers arrive (the minimum that loses no data). MB = 2²⁰ bytes, KB = 2¹⁰.</p>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const run = () => {
        const rate = +g("#io-r").value * 2 ** 20, w = +g("#io-w").value || 1, f = +g("#io-f").value * 1e6;
        const per = rate / w, blocks = rate / (+g("#io-b").value * 2 ** 10);
        const rows = [["Polling", (per * +g("#io-p").value) / f, `${Math.round(per).toLocaleString()} polls/s × ${g("#io-p").value} cycles`], ["Interrupt per transfer", (per * +g("#io-i").value) / f, `${Math.round(per).toLocaleString()} interrupts/s × ${g("#io-i").value} cycles`], ["DMA", (blocks * +g("#io-d").value) / f, `${+blocks.toFixed(1)} blocks/s × ${g("#io-d").value} cycles`]];
        g("#io-bars").innerHTML = rows.map(([k, v, how]) => `<div class="row" style="flex-wrap:nowrap;margin:6px 0"><b style="width:11em;flex:none">${k}</b><div style="flex:1;background:var(--bg);border-radius:4px"><div style="height:24px;border-radius:4px;background:${v > 1 ? "var(--bad)" : "var(--c)"};width:${Math.min(100, Math.max(0.5, v * 100))}%"></div></div><b style="width:6.5em;text-align:right;flex:none">${v > 1 ? "> 100%" : +(v * 100).toPrecision(3) + "%"}</b></div><p class="small mute" style="margin:0 0 4px 11em">${how}</p>`).join("");
        const cf = +g("#cs2-f").value * 1e6, cp = +g("#cs2-p").value / 100, cb = +g("#cs2-b").value, r2 = cf * cp * cb;
        g("#cs2-out").innerHTML = `<div><span>Transfer rate</span><b class="big">${(r2 / 1e6).toLocaleString()} MB/s</b><div class="small mute">${(r2 * 8).toLocaleString()} bits/s (MB = 10⁶ here)</div></div><div><span>CPU keeps</span><b class="big">${+(100 - cp * 100).toFixed(2)}% of cycles</b></div>`;
      };
      root.querySelectorAll("input").forEach((el) => el.addEventListener("input", run));
      run();
    },
  },

  examples: [
    { title: "Polling vs interrupts vs DMA for a fast device", q: "A 1 GHz CPU serves a device delivering 4 MB/s in 4-byte words. A poll costs 400 cycles, an interrupt 500 cycles, and a DMA transfer of an 8 KB block costs 2,000 cycles of CPU time. What fraction of the CPU does each use?",
      steps: ["Words per second: 4 × 2<sup>20</sup> / 4 = 1,048,576.", "Polling (once per word): 1,048,576 × 400 ≈ 4.19 × 10<sup>8</sup> cycles → 41.9%.", "Interrupts: 1,048,576 × 500 ≈ 5.24 × 10<sup>8</sup> → 52.4%.", "DMA: 4 MB / 8 KB = 512 blocks/s × 2,000 = 1,024,000 cycles → 0.1%."], ans: "≈ 41.9%, 52.4% and 0.1% (the calculator's default)." },
    { title: "Polling vs interrupts for a slow device", q: "A device produces 10 events per second. Polling every 1 ms costs 50 µs per poll; alternatively each event raises an interrupt costing 200 µs. Fraction of CPU time for each?",
      steps: ["Polling: 1,000 polls/s × 50 µs = 50 ms per second = 5%.", "Interrupts: 10 × 200 µs = 2 ms per second = 0.2%.", "For rare events interrupts win by a factor of 25 even though each one costs 4× a poll."], ans: "5% vs 0.2%." },
    { title: "Cycle-stealing DMA rate", q: "A DMA controller on a 50 MHz bus steals 5% of bus cycles and moves 4 bytes per stolen cycle. Transfer rate?",
      steps: ["Stolen cycles per second: 50 × 10<sup>6</sup> × 0.05 = 2.5 × 10<sup>6</sup>.", "× 4 bytes = 10<sup>7</sup> bytes/s."], ans: "10 MB/s (8 × 10<sup>7</sup> bits/s), the second calculator's default." },
  ],

  traps: [
    ["Programmed I/O is the least efficient", "The CPU busy-waits; it has the worst CPU utilisation, not the best."],
    ["Burst vs cycle stealing", "Burst mode has higher throughput for bulk data; cycle stealing lets the CPU keep running."],
    ["Poll rate, not data rate", "Polling costs every poll, including the ones that find nothing."],
    ["Order of interrupt steps", "Finish instruction → save PC → load ISR address."],
    ["Bits vs bytes", "DMA rate questions often give bytes per cycle and ask for bits per second: multiply by 8."],
    ["Indian digit grouping", "25,60,000 = 2,560,000. Options in GATE may use either grouping."],
  ],

  quiz: [
    { type: "mcq", q: "Which I/O method lets a controller move a whole block to memory without the CPU executing an instruction per word?", opts: ["Programmed I/O", "Interrupt-driven I/O", "DMA", "Polling"], ans: 2, why: "The DMA controller takes the bus and moves the data itself." },
    { type: "mcq", q: "In memory-mapped I/O, device registers are accessed by:", opts: ["Special IN/OUT instructions", "Ordinary load and store instructions", "DMA only", "Interrupts only"], ans: 1, why: "They occupy addresses in the memory address space." },
    { type: "mcq", q: "With daisy-chained interrupts, a device's priority is set by:", opts: ["Its interrupt vector", "Its position in the chain (nearest the CPU highest)", "Its data rate", "The order of requests"], ans: 1, why: "The acknowledge passes device to device; the first requester keeps it." },
    { type: "nat", q: "A cycle-stealing DMA controller on a 100 MHz bus uses 2% of cycles and moves 4 bytes per cycle. Rate in MB/s (MB = 10<sup>6</sup> bytes)?", ans: 8, why: "100 × 10<sup>6</sup> × 0.02 × 4 = 8 × 10<sup>6</sup>." },
    { type: "mcq", q: "Vectored interrupts are faster than non-vectored ones because:", opts: ["They disable other interrupts", "The device supplies a code identifying its ISR, so no polling of devices is needed", "They skip saving the PC", "They use DMA"], ans: 1, why: "Non-vectored handlers must poll devices to find the source." },
    { type: "nat", q: "A 100 MHz CPU polls a device 200 times per second; each poll costs 1,000 cycles. Percentage of CPU time spent polling?", ans: 0.2, tol: 0.001, why: "200 × 1,000 / 10<sup>8</sup> = 0.002 = 0.2%." },
  ],
});
