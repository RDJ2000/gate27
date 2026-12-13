TOPICS.push({
  id: "processes",
  name: "Processes and threads",
  short: "Processes",
  color: "red",
  what: "What a running program really is, how fork() multiplies them, what threads share, and how a system call crosses into the kernel.",

  idea: `<div class="two"><div class="idea">
    <p>A <b>program</b> is a recipe on disk. A <b>process</b> is a cook actually following it: it has a place in the recipe (program counter), ingredients on the counter (registers, stack, heap) and a ticket at the pass (its PCB, the kernel's record of it).</p>
    <p>The CPU is one stove. The OS keeps many cooks <b>ready</b>, lets one <b>run</b>, and sends a cook who is waiting for the oven (I/O) to stand aside in <b>waiting</b>. Swapping cooks is a <b>context switch</b>: save one cook's state into their ticket, load the next one's.</p>
    <p><b>Threads</b> are several cooks sharing one kitchen: same pantry (code, globals, heap, open files) but each with their own hands and place in the recipe (registers, PC, stack).</p>
  </div><div>
    <svg viewBox="0 0 420 260" width="100%" role="img" aria-label="Process state diagram: new to ready, ready to running when dispatched, running to ready on interrupt, running to waiting on I/O, waiting to ready when I/O completes, running to terminated on exit">
      <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
      <g fill="none" stroke="currentColor" stroke-width="2" marker-end="url(#ar)">
        <path d="M70 60H120"/><path d="M190 48C230 20 260 20 290 48"/><path d="M290 72C260 100 230 100 190 72"/>
        <path d="M330 80V160"/><path d="M290 190C230 220 170 220 155 85"/><path d="M370 60H392" />
      </g>
      <g stroke="var(--c)" stroke-width="3" fill="var(--bg)">
        <rect x="10" y="42" width="60" height="36" rx="18"/><rect x="120" y="42" width="72" height="36" rx="18"/>
        <rect x="290" y="42" width="80" height="36" rx="18"/><rect x="290" y="162" width="80" height="36" rx="18"/>
      </g>
      <g text-anchor="middle" font-weight="700"><text x="40" y="65">New</text><text x="156" y="65">Ready</text><text x="330" y="65">Running</text><text x="330" y="185">Waiting</text><text x="406" y="40" font-size="12">exit</text></g>
      <g font-size="12"><text x="210" y="18">dispatch</text><text x="200" y="110">interrupt / quantum over</text><text x="338" y="125">I/O or event wait</text><text x="160" y="235">I/O done</text><text x="72" y="52">admit</text></g>
    </svg>
    <div class="analogy">There is no arrow from <b>Waiting</b> straight to <b>Running</b>. A process whose I/O finishes must queue up again in Ready.</div>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <div class="row"><label for="fk-code">Code</label>
        <select id="fk-code"><option value="a">for (i = 0; i &lt; n; i++) fork();  printf("x");</option><option value="b">for (i = 0; i &lt; n; i++) { fork(); printf("x"); }</option></select>
        <label for="fk-n">n</label><input id="fk-n" type="number" min="1" max="5" value="3"></div>
      <div class="stats" id="fk-stats"></div>
      <div id="fk-gen" class="scroll"></div>
      <p class="mute small">Each row is the set of processes alive after that fork() call. New processes are filled in. A label like <code>0 1 1</code> records the fork() return path: 1 = took the parent branch, 0 = born as a child there.</p>
    </div>`,
    init(root) {
      const code = root.querySelector("#fk-code"), nIn = root.querySelector("#fk-n");
      const draw = () => {
        const n = Math.min(5, Math.max(1, +nIn.value || 1));
        let procs = [""], rows = [], prints = 0;
        for (let i = 0; i < n; i++) {
          procs = procs.flatMap((p) => [p + "1", p + "0"]);
          rows.push(procs);
          if (code.value === "b") prints += procs.length;
        }
        if (code.value === "a") prints = procs.length;
        root.querySelector("#fk-stats").innerHTML = `<div><span>Processes at the end</span><b class="big">${procs.length}</b></div><div><span>Children created</span><b class="big">${procs.length - 1}</b></div><div><span>"x" printed</span><b class="big">${prints}</b></div>`;
        root.querySelector("#fk-gen").innerHTML = rows.map((r, i) => `<div class="row" style="gap:4px;margin:6px 0;flex-wrap:nowrap"><span class="small mute" style="width:84px;flex:none">after fork ${i + 1}</span>${r.map((p) => `<span class="mono small" style="flex:none;padding:4px 6px;border-radius:4px;${p.endsWith("0") ? "background:var(--c);color:var(--on)" : "background:var(--bg)"}">${p.split("").join(" ")}</span>`).join("")}</div>`).join("") +
          `<p class="small">${code.value === "a" ? `Print is after the loop, so every final process prints once: 2<sup>${n}</sup> = ${prints}.` : `Every process alive after the i-th fork prints once in that iteration: ${rows.map((r) => r.length).join(" + ")} = ${prints} = 2<sup>${n + 1}</sup> − 2.`}</p>`;
      };
      code.addEventListener("change", draw); nIn.addEventListener("input", draw); draw();
    },
  },

  examples: [
    { title: "Which letter prints how many times?", q: `<pre><code>if (fork() == 0) {
    fork();
    printf("A");
} else {
    printf("B");
}</code></pre>`,
      steps: ["The first fork makes P (parent) and C (child). In C, fork() returned 0, so C takes the <code>if</code> branch; P takes <code>else</code>.", "P prints B once.", "C calls fork() again, making C and its child D. Both are inside the <code>if</code> block, so both print A."],
      ans: "A twice, B once (3 lines in total)." },
    { title: "Separate memory after fork", q: `<pre><code>int x = 5;
if (fork() == 0) x = x + 1;
else { wait(NULL); x = x - 1; }
printf("%d ", x);</code></pre> What is printed, and in what order?`,
      steps: ["After fork the child has its own copy of x (5). It sets its copy to 6 and prints 6.", "The parent blocks in wait until the child ends, so the child's print comes first.", "The parent's copy is still 5; it sets it to 4 and prints 4. The child's change is invisible to the parent."],
      ans: "6 4, always in that order because of wait()." },
    { title: "Counting with a loop", q: `How many times does <code>for (i = 0; i &lt; 3; i++) { fork(); printf("x"); }</code> print x?`,
      steps: ["After the 1st fork there are 2 processes, each prints once: 2.", "After the 2nd fork there are 4: 4 more.", "After the 3rd fork there are 8: 8 more.", "Total 2 + 4 + 8 = 14 = 2<sup>4</sup> − 2."],
      ans: "14" },
  ],

  traps: [
    ["Mode switch ≠ context switch", "A system call moves the same process into kernel mode. A context switch changes which process runs. Questions mix these up on purpose."],
    ["Waiting does not go to Running", "When I/O completes the process goes to Ready. Only the dispatcher moves Ready → Running."],
    ["Children, not processes", "n forks give 2<sup>n</sup> processes but 2<sup>n</sup> − 1 <em>children</em>. Read which one is asked."],
    ["Buffered printf", "Without a newline, text sitting in the stdio buffer is copied into the child by fork and printed twice. GATE usually assumes unbuffered output unless the code makes this the point."],
    ["Threads share the heap, not the stack", "A pointer to a local variable passed to another thread is valid only while that stack frame lives."],
    ["User threads and blocking calls", "In the many-to-one model one blocking system call blocks every thread of the process."],
  ],

  quiz: [
    { type: "mcq", q: "Which of these is <em>not</em> shared by threads of the same process?", opts: ["Heap", "Global variables", "Stack", "Open file descriptors"], ans: 2, why: "Each thread needs its own call stack (and registers and PC). Everything else is per process." },
    { type: "nat", q: "How many child processes does <code>for (i = 0; i &lt; 4; i++) fork();</code> create?", ans: 15, why: "2<sup>4</sup> = 16 processes in total, minus the original: 15 children." },
    { type: "nat", q: `How many times is "hi" printed? <code>fork(); fork(); printf("hi");</code>`, ans: 4, why: "Two forks give 4 processes and each prints once." },
    { type: "msq", q: "Which state transitions are possible?", opts: ["Running → Ready", "Waiting → Running", "Ready → Running", "Waiting → Ready"], ans: [0, 2, 3], why: "Running → Ready on preemption, Ready → Running on dispatch, Waiting → Ready when the event happens. Waiting never goes directly to Running." },
    { type: "mcq", q: "With many-to-one (user-level) threads, one thread makes a blocking read(). What happens?", opts: ["Only that thread blocks", "The whole process blocks", "The kernel schedules another thread of the process", "The read becomes non-blocking"], ans: 1, why: "The kernel sees only one schedulable entity, the process, so it blocks the process." },
    { type: "msq", q: "Which happen on a context switch from process P to Q?", opts: ["P's registers are saved in P's PCB", "Q's state is loaded from Q's PCB", "The TLB may need to be flushed or tagged by address space", "P's pages are written to disk"], ans: [0, 1, 2], why: "Saving and restoring state is the switch; a TLB flush (or ASID tagging) avoids using P's translations. Writing pages out is a paging decision, not part of a switch." },
  ],
});
