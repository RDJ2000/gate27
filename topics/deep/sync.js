TOPICS.find((t) => t.id === "sync").deep = [
  { name: "Race condition",
    what: "A bug where the result depends on the exact timing (interleaving) of processes or threads that access shared data, and at least one of them writes.",
    why: `<p>A single high-level statement is several machine steps. <code>x = x + 1</code> is load x into a register, add 1, store back. A context switch (or another core) can run in between, and then one thread's store overwrites the other's: a <b>lost update</b>.</p><p>The bug may appear once in a million runs, which makes it very hard to find by testing. Correctness has to be designed in.</p>`,
    how: `To analyse one: split each statement into its atomic steps, list the possible interleavings (keeping each thread's own order), and compute the result of each. The set of results is the answer. If the question says each statement is atomic, interleave whole statements instead of loads and stores.`,
    when: `<p>Any shared variable that is written by at least one party and read or written by another, without a lock around it. Read-only sharing is safe.</p><p>Classic extremes: two threads each doing <code>x++</code> k times can end anywhere from 2 to 2k (for k ≥ 2). For the smallest value, one thread's stale store wipes out the other's progress.</p>`,
    gate: ["2024-cs1-q40", "2023-q38"] },

  { name: "The critical-section problem",
    what: `The <b>critical section</b> is the part of the code that touches shared data. A solution wraps it in an entry section and an exit section so that the three requirements below hold.`,
    why: "Instead of reasoning about every interleaving, we make the critical section behave as if it were one atomic step: then races are impossible by construction.",
    how: `<ul><li><b>Mutual exclusion</b>: at most one process is inside at a time.</li><li><b>Progress</b>: if nobody is inside and some want in, the choice is made only among those wanting in, and it is not postponed forever. A process in its remainder section cannot block others.</li><li><b>Bounded waiting</b>: after a process asks to enter, there is a limit on how many times others may enter before it does (no starvation).</li></ul>`,
    when: "Exam questions give an entry/exit protocol and ask which requirements hold. Test each one with a concrete scenario: can both get in at once (ME)? Can both get stuck while nobody is inside, or can an uninterested process block the other (progress)? Can one process be overtaken forever (bounded waiting)? Busy waiting is inefficient but not a violation." },

  { name: "Software solutions: from strict alternation to Peterson",
    what: "Entry protocols built only from ordinary shared variables, for two processes.",
    why: "They show exactly why each ingredient of a correct lock is needed, and GATE tests the broken variants.",
    how: `<ul><li><b>Strict alternation</b> (<code>turn</code> only): P<sub>i</sub> waits while turn ≠ i, sets turn = j on exit. ME holds. <b>Progress fails</b>: P0 cannot enter twice in a row even if P1 never wants to.</li><li><b>Flags only</b> (<code>flag[i] = true; while (flag[j]);</code>): ME holds, but if both set their flags together both wait forever. <b>Progress fails</b> (deadlock).</li><li><b>Peterson</b>: <code>flag[i] = true; turn = j; while (flag[j] &amp;&amp; turn == j);</code> The flag says \"I want in\", the turn says \"but you go first if you also want\". Whoever wrote turn last waits. All three requirements hold.</li></ul>`,
    when: "Peterson works for two processes and assumes memory operations are not reordered; on modern multicore CPUs it needs memory barriers. Real systems use hardware instructions instead, but the reasoning pattern is what is examined." },

  { name: "Hardware support: interrupts off, test-and-set, compare-and-swap",
    what: "Atomic instructions that read and modify a memory word in one indivisible step: <code>TestAndSet(&amp;lock)</code> returns the old value and sets it to true; <code>CompareAndSwap(&amp;v, expected, new)</code> writes new only if v equals expected.",
    why: "Software protocols are slow and fragile. One atomic read-modify-write makes a lock trivial.",
    how: `<pre><code>while (TestAndSet(&amp;lock)) ;   // spin until we saw false
/* critical section */
lock = false;</code></pre><p>Disabling interrupts also works on a <em>single</em> CPU, because nothing can preempt the running code.</p>`,
    when: `<p>The simple TSL spinlock gives mutual exclusion and progress but <b>not bounded waiting</b>: an unlucky process can lose the race every time. A queue (ticket lock, or a waiting array) fixes that.</p><p>Disabling interrupts does not work on multiprocessors and must never be given to user programs. Spinning wastes CPU, so spinlocks are used only for very short critical sections, typically on multiprocessors.</p>` },

  { name: "Semaphores",
    what: "An integer S with two atomic operations: <code>wait(S)</code> (also P, down) and <code>signal(S)</code> (also V, up). A <b>counting</b> semaphore can take any value; a <b>binary</b> one only 0 and 1.",
    why: "A single, simple tool that solves both kinds of synchronization: mutual exclusion (S = 1, wait before and signal after the critical section) and ordering (S = 0, \"B waits until A signals\"). With a blocking implementation, waiting costs no CPU.",
    how: `<pre><code>wait(S):   S = S − 1; if (S &lt; 0) { add caller to S.queue; block(); }
signal(S): S = S + 1; if (S &lt;= 0) { remove a process P from S.queue; wakeup(P); }</code></pre><p>In this blocking form, a negative value −k means k processes are blocked on S. Initial value = number of processes allowed through before anyone waits.</p>`,
    when: `<p>Counting semaphores model a pool of k identical resources (initialise to k). Final value after a run = initial − (#wait) + (#signal), in any order. With a counting semaphore of 2 around a critical section, <b>two</b> threads can be inside at once, so races come back.</p><p>Ordering puzzles (print BCABCA…) are solved by making exactly one semaphore 1 and the rest 0, so a single token circulates in the required order.</p>`,
    f: "final value = initial − (number of waits) + (number of signals)",
    gate: ["2022-q19", "2023-q38", "2024-cs2-q46"] },

  { name: "Mutex, spinlock or blocking: which and when",
    what: "A <b>mutex</b> is a lock with an owner: only the thread that locked it can unlock it. A <b>spinlock</b> waits by looping. A <b>blocking</b> lock puts the waiter to sleep.",
    why: "The binary semaphore can be signalled by anyone, which is useful for signalling but error-prone for locking; ownership lets the system detect misuse and handle priority inheritance.",
    how: "Spinning costs CPU time but avoids two context switches; sleeping frees the CPU but costs the switch and wake-up.",
    when: `<ul><li>Critical section shorter than two context switches, on a multiprocessor: spin.</li><li>Long critical sections, or a single CPU: block (spinning on one CPU just burns the quantum while the lock holder cannot run).</li><li>Signal \"event happened\" between different threads: semaphore. Protect data: mutex.</li></ul>` },

  { name: "Deadlocks inside synchronization code",
    what: "Synchronization primitives themselves can create deadlock when processes wait for each other in a cycle.",
    why: "A thread that blocks while holding a lock keeps every other thread that needs that lock blocked too.",
    how: `<p>Typical patterns:</p><ul><li>Waiting on a semaphore that only the other thread can signal while holding the lock it needs (wait(s2) inside the s1-protected section).</li><li>Two locks taken in opposite orders by two threads.</li><li>Producer doing <code>wait(mutex)</code> before <code>wait(empty)</code>: it sleeps holding the mutex.</li></ul>`,
    when: "Trace each possible \"who goes first\" case separately; each case has a single forced execution. Fix by taking locks in one global order and by never sleeping on a condition while holding a lock the waker needs.",
    gate: ["2024-cs2-q46"] },

  { name: "Bounded buffer (producer–consumer)",
    what: "Producers put items into a buffer of N slots, consumers take them out; nobody may write to a full buffer or read from an empty one, and buffer updates must not race.",
    why: "It is the model of every pipeline, I/O buffer and message queue, and it shows both uses of semaphores at once: counting (slots) and mutual exclusion (the buffer pointers).",
    how: `<pre><code>empty = N, full = 0, mutex = 1
producer: wait(empty); wait(mutex); put item; signal(mutex); signal(full);
consumer: wait(full);  wait(mutex); take item; signal(mutex); signal(empty);</code></pre><p>empty counts free slots, full counts filled slots, mutex protects the in/out indices.</p>`,
    when: "Order matters: always wait on the counting semaphore before the mutex. Swapping them in the producer deadlocks when the buffer is full (the producer sleeps holding the mutex the consumer needs). The order of the two signals does not matter." },

  { name: "Readers–writers",
    what: "Many readers may read shared data at once, but a writer needs exclusive access.",
    why: "Plain mutual exclusion would serialise readers needlessly; databases and caches are read far more than written.",
    how: `<pre><code>rw = 1, mutex = 1, readcount = 0
writer: wait(rw); write; signal(rw);
reader: wait(mutex); readcount++; if (readcount == 1) wait(rw); signal(mutex);
        read;
        wait(mutex); readcount--; if (readcount == 0) signal(rw); signal(mutex);</code></pre><p>The first reader locks writers out; the last reader lets them back in.</p>`,
    when: "This \"first readers–writers\" version lets a steady stream of readers <b>starve writers</b>. The second version gives writers priority and can starve readers. Questions often ask which one is starved." },

  { name: "Dining philosophers",
    what: "Five philosophers around a table, one fork between each pair; each needs both neighbouring forks to eat.",
    why: "The simplest picture of a set of processes each needing several shared resources, which leads to deadlock and starvation.",
    how: "Naive solution: every philosopher does wait(left fork) then wait(right fork). If all pick up their left fork at once, each waits for a right fork forever: deadlock (circular wait).",
    when: "Fixes, each breaking one deadlock condition: allow at most four philosophers to sit at once; make one philosopher (or odd ones) pick the right fork first, which breaks the cycle; pick up both forks inside a critical section (only if both are free). Even deadlock-free versions can starve a philosopher unless fairness is added." },

  { name: "Monitors and condition variables",
    what: "A language construct that bundles shared data with the procedures that use it, and guarantees that only one process is active inside the monitor at a time. Condition variables (<code>x.wait()</code>, <code>x.signal()</code>) let a process sleep inside it until a condition holds.",
    why: "Semaphore code is easy to get wrong (a missing signal, a swapped order) and the mistakes are scattered across the program. A monitor makes mutual exclusion automatic and keeps the synchronization in one place.",
    how: "<code>x.wait()</code> releases the monitor and sleeps. <code>x.signal()</code> wakes one waiter; then either the signaller waits (Hoare) or continues and the woken process re-checks its condition (Mesa, used in practice, so waits are written in a <code>while</code> loop).",
    when: "Key difference from semaphores: a signal on a condition variable with no waiter is <b>lost</b> (no count is kept), while a semaphore signal is remembered by incrementing S." },
];
