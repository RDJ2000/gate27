/* Operating System questions from past GATE CS papers, taken from the papers and official answer keys already
   extracted by the gate-cs-2027 app (local-data/). img = the original question picture, for checking the wording.
   Solutions are ours; every one reaches the official key. */
window.PYQ = [
  /* ---------- Processes and threads ---------- */
  { paper: "2023", n: 22, marks: 1, topic: "processes", type: "msq",
    q: "Which one or more of the following need to be saved on a context switch from one thread (T1) of a process to another thread (T2) of the same process?",
    opts: ["Page table base register", "Stack pointer", "Program counter", "General purpose registers"], ans: [1, 2, 3],
    steps: ["Threads of one process share the address space, so the page table (and its base register) does not change.", "Each thread has its own stack, PC and registers: those are exactly what must be saved."] },
  { paper: "2023", n: 23, marks: 1, topic: "processes", type: "msq",
    q: "Which one or more of the following options guarantee that a computer system will transition from user mode to kernel mode?",
    opts: ["Function Call", "<code>malloc</code> Call", "Page Fault", "System Call"], ans: [2, 3],
    steps: ["A system call is a trap into the kernel by definition. A page fault is an exception handled by the kernel.", "A function call stays in user mode. <code>malloc</code> is a library function; it calls the kernel only when the heap must grow, so a switch is not guaranteed."] },
  { paper: "2024-cs1", n: 24, marks: 1, topic: "processes", type: "msq",
    q: "Which of the following statements about threads is/are TRUE?",
    opts: ["Threads can only be implemented in kernel space", "Each thread has its own file descriptor table for open files", "All the threads belonging to a process share a common stack", "Threads belonging to a process are by default not protected from each other"], ans: [3],
    steps: ["User-level thread libraries exist, so A is false.", "Open files belong to the process and are shared, so B is false.", "Each thread has its own stack, so C is false.", "Threads share one address space; any thread can overwrite another's data. D is true."] },
  { paper: "2024-cs1", n: 25, marks: 1, topic: "processes", type: "msq",
    q: "Which of the following process state transitions is/are NOT possible?",
    opts: ["Running to Ready", "Waiting to Running", "Ready to Waiting", "Running to Terminated"], ans: [1, 2],
    steps: ["A waiting process goes to Ready when its event happens; only the dispatcher moves Ready → Running.", "A ready process is not executing, so it cannot issue the I/O request that would make it wait."] },
  { paper: "2024-cs1", n: 57, marks: 2, topic: "processes", type: "nat",
    q: `Consider the following code snippet using the <code>fork()</code> and <code>wait()</code> system calls. Assume that the code compiles and runs correctly, and that the system calls run successfully without any errors.<pre><code>int x = 3;
while (x &gt; 0) {
  fork();
  printf("hello");
  wait(NULL);
  x--;
}</code></pre>The total number of times the <code>printf</code> statement is executed is ______.`,
    ans: 14,
    steps: ["Every process that reaches <code>fork()</code> doubles, and both copies print once in that iteration. Children carry their own copy of x and keep looping.", "Iteration 1: 2 processes print. Iteration 2: 4 print. Iteration 3: 8 print.", "<code>wait</code> only changes the order of the output, not the count: 2 + 4 + 8 = 14 = 2<sup>4</sup> − 2. Try the \"print inside the loop\" option in this stop's simulator with n = 3."] },
  { paper: "2024-cs2", n: 25, marks: 1, topic: "processes", type: "msq",
    q: "Consider a process P running on a CPU. Which one or more of the following events will always trigger a context switch by the OS that results in process P moving to a non-running state (e.g., ready, blocked)?",
    opts: ["P makes a blocking system call to read a block of data from the disk", "P tries to access a page that is in the swap space, triggering a page fault", "An interrupt is raised by the disk to deliver data requested by some other process", "A timer interrupt is raised by the hardware"], ans: [0, 1],
    steps: ["A blocking read and a page fault on a swapped-out page both make P wait for the disk, so P must leave the CPU.", "A disk interrupt for another process is serviced and P may simply resume. A timer interrupt does not always end P's quantum (and P may be the only ready process), so neither is \"always\"."] },
  { paper: "2025-cs1", n: 29, marks: 1, topic: "processes", type: "nat",
    q: `In a multiprogramming environment the following C program segment is executed. A process goes into the I/O queue whenever an I/O related operation is performed. Assume there will always be a context switch whenever a process requests I/O, and also whenever it returns from I/O. The number of times the process will enter the ready queue during its lifetime (not counting when it enters the ready queue when it is run initially) is ______.<pre><code>int main() {
    int x = 0, i = 0;
    scanf("%d", &amp;x);
    for (i = 0; i &lt; 20; i++) {
        x = x + 20;
        printf("%d\\n", x);
    }
    return 0;
}</code></pre>`,
    ans: 21,
    steps: ["Count the I/O operations: one <code>scanf</code> and 20 <code>printf</code>s = 21.", "After each I/O completes the process goes Waiting → Ready, so it re-enters the ready queue 21 times."] },

  /* ---------- CPU scheduling ---------- */
  { paper: "2022", n: 42, marks: 2, topic: "scheduling", type: "mcq",
    q: "Four processes P, Q, R and S are scheduled on a CPU by round robin with a time quantum of 4 units. They arrive in the order P, Q, R, S, all at t = 0. There is exactly one context switch from S to Q, exactly one from R to Q, and exactly two from Q to R. There is no context switch from S to P. Switching to a ready process after another terminates also counts as a context switch. Which one of the following is NOT possible as the CPU burst times?",
    opts: ["P = 4, Q = 10, R = 6, S = 2", "P = 2, Q = 9, R = 5, S = 1", "P = 4, Q = 12, R = 5, S = 4", "P = 3, Q = 7, R = 7, S = 3"], ans: 3,
    steps: ["\"No switch S → P\" means P finishes in its first turn (burst ≤ 4) and S finishes in its first turn too.", "Simulate D: P(3, done) → Q(4, 3 left) → R(4, 3 left) → S(3, done) → Q(3, done) → R(3, done).", "Switches: P→Q, Q→R, R→S, S→Q, Q→R. There is no R → Q switch, but the question needs exactly one. So D is impossible.", "A for comparison: P, Q, R, S, Q, R, Q gives S→Q once, R→Q once, Q→R twice. It fits."] },
  { paper: "2023", n: 27, marks: 1, topic: "scheduling", type: "msq",
    q: "Which one or more of the following CPU scheduling algorithms can potentially cause starvation?",
    opts: ["First-in First-Out", "Round Robin", "Priority Scheduling", "Shortest Job First"], ans: [2, 3],
    note: "The official key accepts both (A, C, D) and (C, D): FIFO can starve the queue only if a process never finishes. Either choice scores here too.", alt: [[0, 2, 3]],
    steps: ["Priority and SJF can postpone a low-priority or long job forever while better ones keep arriving.", "Round Robin always returns to every process within (n − 1)·q.", "FIFO serves everyone in order; it starves others only if a running process never terminates, which is why the key accepts both answers."] },
  { paper: "2024-cs2", n: 37, marks: 2, topic: "scheduling", type: "mcq",
    q: "A single processor system has four processes A, B, C and D, given as (arrival time, CPU burst): A (0, 10), B (2, 6), C (4, 3), D (6, 7). Which one of the following gives the average waiting times under preemptive SRTF and non-preemptive SJF?",
    opts: ["SRTF = 6, NP-SJF = 7", "SRTF = 6, NP-SJF = 7.5", "SRTF = 7, NP-SJF = 7.5", "SRTF = 7, NP-SJF = 8.5"], ans: 1,
    steps: ["SRTF: A 0–2, B 2–4 (6 &lt; 8 left), C 4–7 (3 &lt; 4 left), B 7–11, D 11–18, A 18–26.", "Waiting = CT − AT − BT: A 16, B 3, C 0, D 5 → 24 / 4 = 6.", "NP-SJF: A runs 0–10 (only one there). Then C (3) 10–13, B (6) 13–19, D (7) 19–26.", "Waiting: A 0, B 11, C 6, D 13 → 30 / 4 = 7.5. Enter these in this stop's simulator to watch both Gantt charts."] },
  { paper: "2025-cs1", n: 38, marks: 2, topic: "scheduling", type: "mcq",
    q: "A computer has two processors M1 and M2. Four processes P1, P2, P3, P4 with CPU bursts 20, 16, 25 and 10 ms arrive at the same time and are the only processes. Scheduling is non-preemptive priority. M1 uses the order P1 &gt; P3 &gt; P2 &gt; P4; M2 uses P2 &gt; P3 &gt; P4 &gt; P1. A process is scheduled on a processor if it is free and no other waiting process has a higher priority for it. Ignore context-switch time. What is the average waiting time in ms?",
    opts: ["9.00", "8.75", "6.50", "7.50"], ans: 0,
    steps: ["t = 0: M1 picks its top choice P1 (0–20); M2 picks P2 (0–16).", "t = 16: M2 is free; waiting are P3 and P4; M2 prefers P3: 16–41.", "t = 20: M1 is free; only P4 waits: 20–30.", "Waiting: P1 0, P2 0, P3 16, P4 20 → 36 / 4 = 9."] },
  { paper: "2025-cs2", n: 26, marks: 1, topic: "scheduling", type: "mcq",
    q: "Processes P1, P2, P3, P4 arrive in that order at times 0, 1, 2 and 8 ms, with execution times 10, 13, 6 and 9 ms. SRTF scheduling is used; ignore context switching. What is the average turnaround time in ms?",
    opts: ["22", "15", "37", "19"], ans: 3,
    steps: ["P1 0–2. At t = 2, P3 (6) beats P1 (8 left): P3 2–8.", "t = 8: P1 has 8 left, P4 9, P2 13. P1 8–16, P4 16–25, P2 25–38.", "TAT = CT − AT: P1 16, P2 37, P3 6, P4 17 → 76 / 4 = 19."] },

  /* ---------- Synchronization ---------- */
  { paper: "2022", n: 19, marks: 1, topic: "sync", type: "mcq",
    q: `Threads T1, T2 and T3 run on a single processor, synchronized with binary semaphores S1, S2, S3 (standard wait and signal). They can be context switched in any order at any time.<pre><code>T1: while (true) { wait(S3); print("C"); signal(S2); }
T2: while (true) { wait(S1); print("B"); signal(S3); }
T3: while (true) { wait(S2); print("A"); signal(S1); }</code></pre>Which initialization prints <code>BCABCABCA…</code>?`,
    opts: ["S1 = 1; S2 = 1; S3 = 1", "S1 = 1; S2 = 1; S3 = 0", "S1 = 1; S2 = 0; S3 = 0", "S1 = 0; S2 = 1; S3 = 1"], ans: 2,
    steps: ["The output must start with B, so only T2 may be able to run: S1 = 1 and S2 = S3 = 0.", "Then B signals S3 → only C can run; C signals S2 → only A; A signals S1 → B again. Exactly one token circulates, forcing the order.", "Any other choice leaves a second token, so A or C could print first."] },
  { paper: "2023", n: 38, marks: 2, topic: "sync", type: "mcq",
    q: `<pre><code>incr() { wait(s); X = X+1; signal(s); }
decr() { wait(s); X = X-1; signal(s); }</code></pre>5 threads each call <code>incr</code> once and 3 threads each call <code>decr</code> once on shared X, initially 10. I-1: s is a binary semaphore initialized to 1. I-2: s is a counting semaphore initialized to 2. V1, V2 are the final values of X under I-1 and I-2. What are the minimum possible values of V1 and V2?`,
    opts: ["15, 7", "7, 7", "12, 7", "12, 8"], ans: 2,
    steps: ["I-1: only one thread is ever inside, so there are no lost updates: V1 = 10 + 5 − 3 = 12.", "I-2: two threads can be inside together, so X = X ± 1 can lose updates. To minimise, let one decr thread read X = 10 and pause.", "The other slot runs all 5 incr threads one after another (X becomes 15). The paused decr now writes 9, wiping out every increment.", "The remaining two decrs run normally: 9 → 8 → 7. So V2 = 7."] },
  { paper: "2024-cs1", n: 40, marks: 2, topic: "sync", type: "mcq",
    q: "Threads T1 and T2 update shared a and b, initially a = b = 1. Context switches can happen at any time, but each statement runs atomically. T1: <code>a = a + 1; b = b + 1;</code> T2: <code>b = 2 * b; a = 2 * a;</code> Which option lists all possible (a, b) after both finish?",
    opts: ["(4, 4); (3, 3); (4, 3)", "(3, 4); (4, 3); (3, 3)", "(4, 4); (4, 3); (3, 4)", "(2, 2); (2, 3); (3, 4)"], ans: 0,
    steps: ["Name the statements a1 = (a = a + 1), b1 = (b = b + 1), b2 = (b = 2b), a2 = (a = 2a). Statements are atomic, so only their order matters, and each thread keeps its own order: 6 interleavings.", "a1 b1 b2 a2 (T1 first): a = 4, b = 4.", "b2 a2 a1 b1 (T2 first): a = 3, b = 3.", "The other four (a1 b2 b1 a2, a1 b2 a2 b1, b2 a1 b1 a2, b2 a1 a2 b1) all double b before incrementing it and increment a before doubling it: a = 4, b = 3.", "(3, 4) would need a doubled before its increment but b incremented before its doubling, i.e. a2 before a1 and b1 before b2. With a1 before b1 and b2 before a2 that forms a cycle, so it is impossible."] },
  { paper: "2024-cs2", n: 46, marks: 2, topic: "sync", type: "msq",
    q: `Threads T1 and T2 share semaphores s1 (initialized to 1) and s2 (initialized to 0), and a global x (initialized to 0).<pre><code>// T1              // T2
wait(s1);          wait(s1);
x = x+1;           x = x+1;
print(x);          print(x);
wait(s2);          signal(s2);
signal(s1);        signal(s1);</code></pre>Which outcomes are possible when T1 and T2 run concurrently?`,
    opts: ["T1 runs first and prints 1, T2 runs next and prints 2", "T2 runs first and prints 1, T1 runs next and prints 2", "T1 runs first and prints 1, T2 does not print anything (deadlock)", "T2 runs first and prints 1, T1 does not print anything (deadlock)"], ans: [1, 2],
    steps: ["If T1 gets s1 first: it prints 1, then blocks on s2 (= 0) while holding s1. T2 blocks on s1 forever. Deadlock: C is possible, A is not.", "If T2 gets s1 first: it prints 1, signals s2 and s1. T1 then prints 2 and passes wait(s2). B is possible, D is not."] },

  /* ---------- Deadlock ---------- */
  { paper: "2022", n: 26, marks: 1, topic: "deadlock", type: "msq",
    q: "Which of the following statements is/are TRUE with respect to deadlocks?",
    opts: ["Circular wait is a necessary condition for the formation of deadlock.", "In a system where each resource has more than one instance, a cycle in its wait-for graph indicates the presence of a deadlock.", "If the current allocation of resources to processes leads the system to unsafe state, then deadlock will necessarily occur.", "In the resource-allocation graph of a system, if every edge is an assignment edge, then the system is not in deadlock state."], ans: [0, 3],
    steps: ["A is one of the four necessary conditions.", "B is false: with multiple instances a cycle is necessary but not sufficient.", "C is false: unsafe means deadlock is possible, not certain.", "D is true: with no request edges nobody is waiting, so nobody is deadlocked."] },
  { paper: "2025-cs2", n: 48, marks: 2, topic: "deadlock", type: "msq",
    q: "Active processes P1–P4; resources R1–R4, one instance each. Assignment edges: R1 → P1, R2 → P2, R3 → P3, R4 → P4. Claim (waiting) edges: P1 → R2, P2 → R3, P3 → R1, P2 → R4, P4 → R2. Which statements are correct?",
    opts: ["Aborting P1 makes the system deadlock free.", "Aborting P3 makes the system deadlock free.", "Aborting P2 makes the system deadlock free.", "Aborting P1 and P4 makes the system deadlock free."], ans: [2, 3],
    steps: ["Turn it into a wait-for graph: P1 → P2 (R2), P2 → P3 (R3), P3 → P1 (R1), P2 → P4 (R4), P4 → P2 (R2).", "Two cycles: P1 → P2 → P3 → P1 and P2 → P4 → P2. Single instances, so both are deadlocks.", "Aborting P2 breaks both cycles. Aborting P1 and P4 breaks one each. Aborting only P1 or only P3 leaves P2 ⇄ P4."] },

  /* ---------- Memory management ---------- */
  { paper: "2023", n: 58, marks: 2, topic: "memory", type: "nat",
    q: "A computer has 57-bit virtual addressing with multi-level tree-structured page tables of L levels. The page size is 4 KB and a page-table entry at any level is 8 bytes. The value of L is ______.",
    ans: 5,
    steps: ["Offset: 12 bits, so 57 − 12 = 45 bits of page number.", "One page holds 4096 / 8 = 512 = 2<sup>9</sup> entries, so each level resolves 9 bits.", "45 / 9 = 5 levels."] },
  { paper: "2024-cs1", n: 62, marks: 2, topic: "memory", type: "nat",
    q: "A memory management system uses 2 KB pages. Physical and virtual addresses start from 0. Pages 0, 1, 2, 3 are in frames 1, 3, 2, 0 respectively. The physical address (decimal) for virtual address 2500 (decimal) is ______.",
    ans: 6596,
    steps: ["2500 / 2048 = page 1, offset 2500 − 2048 = 452.", "Page 1 is in frame 3: 3 × 2048 + 452 = 6144 + 452 = 6596."] },
  { paper: "2024-cs2", n: 24, marks: 1, topic: "memory", type: "msq",
    q: "Which of the following tasks is/are the responsibility of the memory management unit (MMU) in a system with paging-based memory management?",
    opts: ["Allocate a new page table for a newly created process", "Translate a virtual address to a physical address using the page table", "Raise a trap when a virtual address is not found in the page table", "Raise a trap when a process tries to write to a page marked with read-only permission in the page table"], ans: [1, 2, 3],
    steps: ["The MMU is hardware: it translates addresses and raises traps (page fault, protection fault).", "Allocating a page table is a software decision made by the OS, so A is not the MMU's job."] },
  { paper: "2024-cs2", n: 64, marks: 2, topic: "memory", type: "nat",
    q: "A 32-bit system has 4 KB pages and 4-byte page-table entries, with a 2-level page table: an outer page directory and inner page tables. The outer directory page is allocated at process creation; a page of the inner table is allocated only if it holds at least one valid entry. A process accesses 2000 unique pages, none swapped out. Let X and Y be the minimum and maximum number of pages across the two levels of its page table. X + Y = ______.",
    ans: 1028,
    steps: ["Each page holds 4096 / 4 = 1024 entries, so one inner-table page covers 1024 consecutive pages, and the directory has 1024 entries.", "Minimum: pack the 2000 pages tightly: ⌈2000 / 1024⌉ = 2 inner pages + 1 directory = 3.", "Maximum: spread them so each lands under a different directory entry: at most 1024 inner pages (only 1024 exist) + 1 directory = 1025.", "3 + 1025 = 1028."] },
  { paper: "2025-cs1", n: 14, marks: 1, topic: "memory", type: "mcq",
    q: "A demand paging system has a 32-bit logical address, 20-bit physical address and 2048-byte pages, byte addressable. What is the maximum number of entries in the page table?",
    opts: ["2<sup>21</sup>", "2<sup>20</sup>", "2<sup>22</sup>", "2<sup>24</sup>"], ans: 0,
    steps: ["Entries = number of logical pages = 2<sup>32</sup> / 2<sup>11</sup> = 2<sup>21</sup>.", "The physical address size decides the frame-number width, not the number of entries."] },
  { paper: "2025-cs2", n: 58, marks: 2, topic: "memory", type: "nat",
    q: "A logical address space of 2<sup>32</sup> bytes uses two-level paging with 4096-byte pages. A logical address is split into a b-bit index into the outer page table, an offset within the page of the inner page table, and an offset within the page. Each inner page-table entry is 8 bytes; all pages have the same size. The value of b is ______.",
    ans: 11,
    steps: ["Page offset: 12 bits.", "One inner-table page holds 4096 / 8 = 512 entries: 9 bits.", "b = 32 − 12 − 9 = 11."] },

  /* ---------- Virtual memory ---------- */
  { paper: "2022", n: 64, marks: 2, topic: "vm", type: "nat",
    q: "A demand paging system has four page frames (initially empty) and LRU replacement. For the reference string 7, 2, 7, 3, 2, 5, 3, 4, 6, 7, 7, 1, 5, 6, 1 the page fault rate (faults / memory accesses, rounded to one decimal place) is ______.",
    ans: 0.6, tol: 0.001,
    steps: ["Faults on 7, 2, 3, 5 (frames fill), hits on 7, 2, 3.", "4 evicts 7, 6 evicts 2, 7 evicts 5, 7 hits, 1 evicts 3, 5 evicts 4, 6 hits, 1 hits.", "Faults: 4 + 5 = 9 out of 15 = 0.6. Paste the string into this stop's simulator with 4 frames and LRU."] },
  { paper: "2023", n: 57, marks: 2, topic: "vm", type: "nat",
    q: `<code>int D[128][128];</code> is stored in row-major order. Demand paging is used; each frame holds 512 elements of D. LRU replacement is used and the process has 30 frames. It runs:<pre><code>for (int i = 0; i &lt; 128; i++)
   for (int j = 0; j &lt; 128; j++)
        D[j][i] *= 10;</code></pre>The number of page faults is ______.`,
    ans: 4096,
    steps: ["One page = 512 elements = 4 rows, so D spans 128 / 4 = 32 pages.", "The inner loop walks down a column: rows 0–127, touching all 32 pages in order (4 consecutive accesses per page): 32 faults per column at least.", "With 30 frames and LRU, cycling through 32 pages in the same order evicts each page just before it is needed again, so every column faults on all 32 pages.", "128 columns × 32 = 4096."] },
  { paper: "2025-cs1", n: 54, marks: 2, topic: "vm", type: "nat",
    q: "A modified optimal page replacement: the OS correctly predicts only the next 4 page references (including the current one) when allocating a frame. The process accesses 1, 3, 2, 4, 2, 3, 1, 2, 4, 3, 1, 4. With three initially empty frames, the number of page faults is ______.",
    ans: 6,
    steps: ["1, 3, 2: three faults.", "4 faults. Window 4, 2, 3, 1: 2 is next used soonest, then 3, then 1, so evict 1 → {4, 3, 2}. 2 and 3 hit.", "1 faults. Window 1, 2, 4, 3: evict 3 (latest) → {4, 1, 2}. 2 and 4 hit.", "3 faults. Window 3, 1, 4: 2 is not in the window, so evict 2 → {4, 1, 3}. 1 and 4 hit.", "Total 3 + 1 + 1 + 1 = 6."] },
  { paper: "2025-cs2", n: 47, marks: 2, topic: "vm", type: "msq",
    q: `A demand paging system has three frames and the reference string 1 2 3 4 5 4 1 6 4 5 1 3 2. The frames evolve as follows (* = a replacement):<div class="scroll"><table class="pt"><tr><th>after</th><th>1</th><th>2</th><th>3</th><th>4*</th><th>5*</th><th>4</th><th>1</th><th>6*</th><th>4</th><th>5</th><th>1*</th><th>3*</th><th>2*</th></tr><tr><th>F1</th><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>6</td><td>6</td><td>6</td><td>6</td><td>6</td><td>2</td></tr><tr><th>F2</th><td>–</td><td>2</td><td>2</td><td>4</td><td>4</td><td>4</td><td>4</td><td>4</td><td>4</td><td>4</td><td>1</td><td>1</td><td>1</td></tr><tr><th>F3</th><td>–</td><td>–</td><td>3</td><td>3</td><td>5</td><td>5</td><td>5</td><td>5</td><td>5</td><td>5</td><td>5</td><td>3</td><td>3</td></tr></table></div>Which policy or policies could be in use?`,
    opts: ["Least Recently Used", "Least Frequently Used", "Most Frequently Used", "Optimal"], ans: [3],
    steps: ["First replacement (4): 2 was evicted. LRU would evict 1 (least recently used). Not LRU.", "Replacement on 6: frames 1, 4, 5 with use counts 2, 2, 1. LFU would evict 5, but 1 was evicted. Not LFU.", "Replacement on 3: frames 6, 1, 5 with counts 1, 3, 2. MFU would evict 1, but 5 was evicted. Not MFU.", "Optimal matches every step (e.g. on 4, page 2 is next used farthest away). Run the string in this stop's simulator with Optimal to see the same table."] },

  /* ---------- File systems ---------- */
  { paper: "2022", n: 63, marks: 2, topic: "files", type: "nat",
    q: "File systems A and B use contiguous and linked allocation respectively. A 100-block file is stored in both. A new block is inserted in the middle (between the 50th and 51st blocks); its data is already in memory. There are enough free blocks after the file and the file control blocks are in memory. If n<sub>A</sub> and n<sub>B</sub> are the disk accesses needed in A and B, n<sub>A</sub> + n<sub>B</sub> = ______.",
    ans: 153,
    steps: ["Contiguous: blocks 51–100 must each move one place: 50 reads + 50 writes, then write the new block: n<sub>A</sub> = 101.", "Linked: follow the chain to block 50: 50 reads. Write the new block (pointing to old block 51): 1 write. Rewrite block 50's pointer: 1 write. n<sub>B</sub> = 52.", "101 + 52 = 153."] },
  { paper: "2025-cs1", n: 51, marks: 2, topic: "files", type: "nat",
    q: "A 512 MB disk is divided into 64 KB blocks. A file uses linked allocation; each data block reserves 4 bytes for the pointer to the next block (the last holds a 4-byte NULL). A 1 MB file is stored. With 1K = 2<sup>10</sup> and 1M = 2<sup>20</sup>, the space wasted by internal fragmentation, in bytes, is ______.",
    ans: 65468,
    steps: ["Data per block: 65,536 − 4 = 65,532 bytes.", "1,048,576 / 65,532 = 16.0009…, so 17 blocks are needed.", "Data capacity of 17 blocks: 17 × 65,532 = 1,114,044. Wasted: 1,114,044 − 1,048,576 = 65,468."] },

  /* ---------- I/O and disk ---------- */
  { paper: "2022", n: 17, marks: 1, topic: "disk", type: "mcq",
    q: "Which one of the following facilitates transfer of bulk data from hard disk to main memory with the highest throughput?",
    opts: ["DMA based I/O transfer", "Interrupt driven I/O transfer", "Polling based I/O transfer", "Programmed I/O transfer"], ans: 0,
    steps: ["With DMA the controller moves the whole block to memory and interrupts the CPU once at the end. The other methods involve the CPU in every word."] },
  { paper: "2023", n: 34, marks: 1, topic: "disk", type: "nat",
    q: "A keyboard is used at 1 keystroke per second. The system polls it every 10 ms, using 100 µs per poll, plus 200 µs to process a keystroke when one is found. T1 is the fraction of a second spent polling and processing. Alternatively, interrupts are used: one per keystroke, 1 ms in total to service it and process the key. T2 is that fraction. T1 / T2 (one decimal place) = ______.",
    ans: 10.2, tol: 0.001,
    steps: ["Polling: 100 polls per second × 100 µs = 10 ms, plus 200 µs for the one keystroke: 10.2 ms per second.", "Interrupts: 1 keystroke × 1 ms = 1 ms per second.", "10.2 / 1 = 10.2."] },
  { paper: "2024-cs1", n: 15, marks: 1, topic: "disk", type: "mcq",
    q: "Which one of the following statements is FALSE?",
    opts: ["In the cycle stealing mode of DMA, one word of data is transferred between an I/O device and main memory in a stolen cycle", "For bulk data transfer, the burst mode of DMA has a higher throughput than the cycle stealing mode", "Programmed I/O mechanism has a better CPU utilization than the interrupt driven I/O mechanism", "The CPU can start executing an interrupt service routine faster with vectored interrupts than with non-vectored interrupts"], ans: 2,
    steps: ["Programmed I/O makes the CPU busy-wait on the device, so its CPU utilisation is worse than interrupt-driven I/O. C is the false one; the others are standard facts."] },
  { paper: "2024-cs1", n: 54, marks: 2, topic: "disk", type: "nat",
    q: "A 512 GB hard disk has 32 storage surfaces. There are 4096 sectors per track and each sector holds 1024 bytes. The number of cylinders is ______.",
    note: "Disk geometry. Magnetic disks were dropped from the 2027 Computer Organization syllabus, so treat this as background.",
    ans: 4096,
    steps: ["One track: 4096 × 1024 B = 2<sup>22</sup> B. One cylinder (a track on each of 32 surfaces): 2<sup>27</sup> B.", "Cylinders = 2<sup>39</sup> / 2<sup>27</sup> = 2<sup>12</sup> = 4096."] },
  { paper: "2024-cs2", n: 11, marks: 1, topic: "disk", type: "mcq",
    q: "A computer has a 4 MHz processor. Its DMA controller transfers 8 bytes per cycle from a device to main memory by cycle stealing at regular intervals. If 1% of processor cycles are used for DMA, what is the data transfer rate in bits per second?",
    opts: ["2,56,000", "3,200", "25,60,000", "32,000"], ans: 2,
    steps: ["Cycles per second used by DMA: 1% of 4 × 10<sup>6</sup> = 40,000.", "40,000 × 8 bytes = 320,000 B/s = 2,560,000 bits/s (written 25,60,000 in Indian grouping)."] },
  { paper: "2024-cs2", n: 53, marks: 2, topic: "disk", type: "nat",
    q: "A disk spins at 6000 RPM with average seek time 5 ms, 500 sectors per track and 512-byte sectors. A file occupies 3000 sectors located randomly on the disk. Assuming average rotational latency, the total time in seconds (2 decimal places) to read the whole file is ______.",
    ans: 30.06, range: [29.5, 30.5],
    steps: ["One rotation: 60 / 6000 s = 10 ms, so average latency is 5 ms.", "Transfer one sector: 10 ms / 500 = 0.02 ms.", "Sectors are random, so each pays seek + latency + transfer = 5 + 5 + 0.02 = 10.02 ms.", "3000 × 10.02 ms = 30.06 s (the key accepts 29.5 to 30.5)."] },
  { paper: "2025-cs1", n: 11, marks: 1, topic: "disk", type: "mcq",
    q: "A program runs on a non-pipelined single processor. An external device interrupts asynchronously and the processor must run the interrupt service routine (ISR). The steps (not in order): (i) save the program counter; (ii) load the PC with the start address of the ISR; (iii) finish the present instruction. What is the correct sequence?",
    opts: ["(iii), (i), (ii)", "(i), (iii), (ii)", "(i), (ii), (iii)", "(iii), (ii), (i)"], ans: 0,
    steps: ["Interrupts are recognised between instructions, so the current one finishes first.", "The return address (PC) must be saved before the PC is overwritten with the ISR's address."] },
];
