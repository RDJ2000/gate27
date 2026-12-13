TOPICS.push({
  id: "sync",
  name: "Synchronization",
  short: "Synchronization",
  color: "amber",
  what: "Why x++ is not one step, what a correct critical-section solution must guarantee, and how semaphores solve the classic problems.",

  idea: `<div class="two"><div class="idea">
    <p>Two people share one notebook that holds a running total. Each one reads the total, adds their amount in their head, and writes the result back. If they both read before either writes, one update is lost. That is a <b>race condition</b>: the answer depends on timing.</p>
    <p>The fix is a rule that only one person may hold the notebook at a time. The code that touches shared data is the <b>critical section</b>; the rule around it is the <b>lock</b>. A <b>semaphore</b> is a counter of tokens: take one to enter (<code>wait</code> / P), return it on leaving (<code>signal</code> / V). With no tokens left, you wait.</p>
  </div><div>
    <div class="f">x = x + 1  is really three steps:
  r = x        (load)
  r = r + 1    (compute)
  x = r        (store)</div>
    <div class="analogy">The simulator below lets you choose who moves next and watch updates get lost.</div>
  </div></div>`,

  sim: {
    html: `<div class="sim">
      <div class="two"><div>
        <p><b>Shared x starts at 5.</b> Thread A does <code>x = x + 1</code>, thread B does <code>x = 2 * x</code>. Pick who executes the next machine step.</p>
        <div class="row"><button class="pri" id="rc-a">Step A</button><button class="pri" id="rc-b">Step B</button><button id="rc-r">Reset</button></div>
        <div class="stats" id="rc-st"></div>
        <ol class="steps" id="rc-log"></ol>
      </div><div>
        <p><b>All 20 interleavings and the final x</b></p>
        <div id="rc-all"></div>
        <p class="mute small">Only 12 and 11 are "correct" (A then B, or B then A). Every other result is a lost update.</p>
      </div></div>
    </div>`,
    init(root) {
      const g = (s) => root.querySelector(s);
      const A = [["rA = x", (s) => (s.rA = s.x)], ["rA = rA + 1", (s) => (s.rA += 1)], ["x = rA", (s) => (s.x = s.rA)]];
      const B = [["rB = x", (s) => (s.rB = s.x)], ["rB = 2 * rB", (s) => (s.rB *= 2)], ["x = rB", (s) => (s.x = s.rB)]];
      const runSeq = (seq) => { const s = { x: 5, rA: "–", rB: "–" }; let i = 0, j = 0; for (const c of seq) (c === "A" ? A[i++] : B[j++])[1](s); return s.x; };
      let st, i, j, log;
      const reset = () => { st = { x: 5, rA: "–", rB: "–" }; i = j = 0; log = []; draw(); };
      const draw = () => {
        g("#rc-st").innerHTML = `<div><span>x</span><b class="big">${st.x}</b></div><div><span>A's register</span><b class="big">${st.rA}</b></div><div><span>B's register</span><b class="big">${st.rB}</b></div>`;
        g("#rc-log").innerHTML = log.map((l) => `<li>${l}</li>`).join("") + (i === 3 && j === 3 ? `<li><b>Done: x = ${st.x}</b>${st.x === 12 || st.x === 11 ? " (a serial result)" : " (an update was lost)"}</li>` : "");
        g("#rc-a").disabled = i === 3; g("#rc-b").disabled = j === 3;
        g("#rc-a").textContent = i < 3 ? "A: " + A[i][0] : "A finished";
        g("#rc-b").textContent = j < 3 ? "B: " + B[j][0] : "B finished";
      };
      g("#rc-a").addEventListener("click", () => { if (i < 3) { A[i][1](st); log.push("A: " + A[i++][0]); draw(); } });
      g("#rc-b").addEventListener("click", () => { if (j < 3) { B[j][1](st); log.push("B: " + B[j++][0]); draw(); } });
      g("#rc-r").addEventListener("click", reset);
      const groups = {};
      OS.interleavings(3, 3).forEach((sq) => { const v = runSeq(sq); (groups[v] = groups[v] || []).push(sq); });
      const keys = Object.keys(groups).sort((a, b) => a - b);
      g("#rc-all").innerHTML = keys.map((k) => `<div class="row" style="margin:6px 0;align-items:center;flex-wrap:nowrap"><b class="mono" style="width:3ch;flex:none">${k}</b><div style="flex:none;height:22px;border-radius:4px;background:${k == 12 || k == 11 ? "var(--ok)" : "var(--bad)"};width:${groups[k].length * 12}px"></div><span class="small mute">${groups[k].length} of 20, e.g. <span class="mono">${groups[k][0]}</span></span></div>`).join("");
      reset();
    },
  },

  examples: [
    { title: "Final value of a counting semaphore", q: "A counting semaphore starts at 7. Twenty wait (P) and fifteen signal (V) operations complete in some order. What is its final value?",
      steps: ["Each P subtracts one and each V adds one, whatever the order.", "7 − 20 + 15 = 2."], ans: "2" },
    { title: "Swapping two waits in the producer", q: "In the bounded-buffer solution the producer is changed to <code>wait(mutex); wait(empty); ...</code>. What can go wrong?",
      steps: ["Let the buffer be full, so empty = 0.", "The producer takes the mutex, then blocks on empty while still holding the mutex.", "The consumer needs the mutex to remove an item, so it blocks too. Neither can proceed."],
      ans: "Deadlock when the buffer is full. Always wait on the counting semaphore before the mutex." },
    { title: "Smallest possible result of a shared counter", q: "x = 0. Two threads each run <code>for (k = 0; k &lt; 5; k++) x = x + 1;</code> with no lock. What is the smallest value x can end with?",
      steps: ["A loads 0 into its register and is paused.", "B runs 4 full iterations (x becomes 4).", "A stores 1. B loads 1 into its register and is paused.", "A runs its remaining 4 iterations (x becomes 5).", "B adds 1 and stores 2. B is done."], ans: "2 (for any loop count of 2 or more)." },
    { title: "Which requirement fails?", q: `Two processes use a shared array <code>flag</code>, both false at start. Pi runs <code>flag[i] = true; while (flag[j]); CS; flag[i] = false;</code>`,
      steps: ["Mutual exclusion holds: a process enters only if the other's flag is false, and it raised its own flag first.", "If both set their flags before either tests, both spin forever. Nobody is in the critical section, yet nobody can enter."], ans: "Progress fails (they can deadlock). Mutual exclusion holds." },
  ],

  traps: [
    ["Order of semaphore waits", "Wait on the resource-count semaphore (empty / full) first, then the mutex. Reversing them can deadlock."],
    ["Negative semaphore values", "In the blocking definition S = −3 means three processes are blocked. In the busy-wait definition S never goes below 0."],
    ["Disabling interrupts", "Works on a single CPU only, and is unsafe to give to user programs."],
    ["Progress vs bounded waiting", "Progress is about deciding at all; bounded waiting is about fairness to one specific waiter. A TSL spinlock has progress but not bounded waiting."],
    ["Monitor signal is not remembered", "If no one waits on the condition, signal does nothing. A semaphore signal is remembered in the count."],
    ["Peterson's on real hardware", "It assumes loads and stores are not reordered. Modern CPUs need memory barriers for it to work."],
  ],

  quiz: [
    { type: "mcq", q: "Strict alternation using a single <code>turn</code> variable violates which requirement?", opts: ["Mutual exclusion", "Progress", "Both", "Neither"], ans: 1, why: "A process that is not interested can block the other from entering a second time." },
    { type: "nat", q: "A counting semaphore starts at 10. Then 12 P and 7 V operations are performed. Final value?", ans: 5, why: "10 − 12 + 7 = 5." },
    { type: "msq", q: "Which must any correct critical-section solution satisfy?", opts: ["Mutual exclusion", "Progress", "Bounded waiting", "No busy waiting"], ans: [0, 1, 2], why: "Busy waiting is inefficient but allowed. The other three are the definition." },
    { type: "nat", q: "Two threads each execute <code>x = x + 1</code> three times on a shared x that starts at 0, with no lock. What is the minimum final value?", ans: 2, why: "One thread's stale store can wipe the other's progress twice; the classic schedule leaves 2." },
    { type: "mcq", q: "A spinlock built on test-and-set provides:", opts: ["Mutual exclusion only", "Mutual exclusion and progress, not bounded waiting", "All three requirements", "None, because it busy-waits"], ans: 1, why: "An unlucky process can lose the race every time, so waiting is not bounded." },
    { type: "mcq", q: "Producer: <code>wait(mutex); wait(empty); put; signal(mutex); signal(full);</code> with consumer unchanged. Result?", opts: ["Correct", "Deadlock possible when the buffer is full", "Deadlock possible when the buffer is empty", "Race on the buffer"], ans: 1, why: "The producer sleeps on empty while holding the mutex the consumer needs." },
  ],
});
