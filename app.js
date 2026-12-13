/* Router, layout (subject bar + chapter sidebar), page renderer, and the question engine shared by self-checks and GATE questions.
   Chapters register in window.TOPICS (topics/*.js); past GATE questions in window.PYQ (topics/pyq-os.js). */
{
  const ALL = window.TOPICS, ALLQ = window.PYQ || [];
  ALL.forEach((t) => (t.subject = t.subject || "os"));
  ALLQ.forEach((x) => (x.subject = x.subject || "os"));
  const SUBJECTS = ["Aptitude", "Discrete maths", "Engineering maths", "Programming and DS", "Algorithms", "Operating system", "Databases", "Networks", "Computer organization", "Digital logic", "Theory of computation", "Compilers"];
  /* Live subjects: route names for the overview, the all-questions page and the revision chapter */
  const SUBJ = {
    os: { name: "Operating system", short: "OS", home: "", pyq: "pyq", rev: "revision",
      hero: "Operating systems, one station at a time",
      scope: "GATE CS 2027 Operating System section (system calls, processes, threads, IPC, concurrency and synchronization, deadlock, CPU and I/O scheduling, memory management and virtual memory, file systems)" },
    coa: { name: "Computer organization", short: "COA", home: "coa", pyq: "coa-pyq", rev: "coa-revision",
      hero: "Computer organization, from instruction to memory",
      scope: "GATE CS 2027 Computer Organization and Architecture section (machine instructions and addressing modes, ALU, data path and control unit, instruction pipelining and hazards, memory hierarchy: cache, main memory and secondary storage, I/O interface: interrupt and DMA). Number representation and floating point sit under Digital Logic in the official syllabus; they are taught here because COA questions depend on them. Magnetic disks were dropped from COA for 2027" },
    algo: { name: "Algorithms", short: "Algorithms", home: "algo", pyq: "algo-pyq", rev: "algo-revision",
      hero: "Algorithms, from growth rates to shortest paths",
      scope: "GATE CS 2027 Algorithms section (searching, sorting, hashing; asymptotic worst-case time and space complexity; algorithm design techniques: greedy, dynamic programming and divide-and-conquer; graph traversals, minimum spanning trees, shortest paths). Recurrence solving is included because complexity questions depend on it; heaps and search trees as data structures belong to Programming and Data Structures" },
  };
  let S = "os", T = [], Q = [];
  const use = (s) => { S = s; T = ALL.filter((t) => t.subject === s); Q = ALLQ.filter((x) => x.subject === s); };
  use("os");
  const nameOf = (s) => Object.keys(SUBJ).find((k) => SUBJ[k].name === s);
  const COLORS = { red: ["var(--red)", "#fff"], blue: ["var(--blue)", "#fff"], amber: ["var(--amber)", "#111"], green: ["var(--green)", "#fff"], ink: ["var(--ink)", "var(--bg)"] };
  const $ = (s, el = document) => el.querySelector(s);
  const main = $("#main"), side = $("#side");
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem("os-notes:" + k)) || {}; } catch { return {}; } },
    set(k, v) { try { localStorage.setItem("os-notes:" + k, JSON.stringify(v)); } catch {} },
  };
  const paperName = (p) => { const [y, s] = p.split("-cs"); return "GATE " + y + (s ? " · Set " + s : ""); };
  const pyqId = (x) => x.paper + "-q" + x.n;
  const pyqOf = (id) => Q.filter((x) => x.topic === id);
  let span = "";
  const papers = () => new Set(Q.map((x) => x.paper)).size;
  const ruleNames = (t) => (t.deep || []).map((d) => d.name.replace(/<[^>]+>/g, ""));
  const brand = () => SUBJ[S].short + " for GATE";

  /* ---------- subject bar ---------- */
  function subjBar() {
    const nav = $("#subjects");
    nav.innerHTML = SUBJECTS.map((s) => { const k = nameOf(s);
      return k ? `<a href="#${SUBJ[k].home}"${k === S ? ' aria-current="true"' : ""}>${s}</a>` : `<span aria-disabled="true" title="Coming soon">${s}<small>soon</small></span>`; }).join("");
    const cur = $("[aria-current]", nav);
    nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 24;
  }

  const scoreOf = (t) => {
    if (!t.quiz) return "";
    const s = store.get("quiz:" + t.id), tried = Object.keys(s).length;
    return tried ? Object.values(s).filter(Boolean).length + " / " + t.quiz.length + " right" : t.quiz.length + " checks";
  };

  function setColor(t) {
    const [c, on] = COLORS[t ? t.color : "blue"];
    document.documentElement.style.setProperty("--c", c);
    document.documentElement.style.setProperty("--on", on);
  }

  /* ---------- chapter sidebar ---------- */
  function sidebar(cur, secs) {
    const item = (t) => {
      const here = cur && cur.id === t.id;
      let sub = "";
      if (here && secs) sub = `<ul class="sub">${secs.map((s) => `<li><a href="#${t.id}" data-to="s-${s[0]}">${s[1]}</a>${s[0] === "deep" ? `<ul>${ruleNames(t).map((r, k) => `<li><a href="#${t.id}" data-to="t-${k}">${r}</a></li>`).join("")}</ul>` : ""}</li>`).join("")}</ul>`;
      return `<li class="${here ? "open" : ""}" style="--lc:${COLORS[t.color][0]}"><a class="ch" href="#${t.id}"${here ? ' aria-current="page"' : ""}><i></i>${t.name}${pyqOf(t.id).length ? `<small>${pyqOf(t.id).length} GATE</small>` : ""}</a>${sub}</li>`;
    };
    const P = SUBJ[S], chapters = T.filter((t) => t.id !== P.rev), rev = T.find((t) => t.id === P.rev);
    side.innerHTML = `<a class="subj" href="#${P.home}"${!cur && location.hash.slice(1) !== P.pyq ? ' aria-current="page"' : ""}>${P.name}</a>
      <p class="small mute">${chapters.length} chapters · ${Q.length} GATE questions (${span})</p>
      <ol class="chaps">${chapters.map(item).join("")}</ol>
      <p class="grp">Practice</p>
      <ol class="chaps">
        <li style="--lc:var(--ink)"><a class="ch" href="#${P.pyq}"${location.hash === "#" + P.pyq ? ' aria-current="page"' : ""}><i></i>All GATE questions<small>${Q.length}</small></a></li>
        ${rev ? item(rev) : ""}
      </ol>`;
  }
  side.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    if (a.dataset.to) { e.preventDefault(); const el = document.getElementById(a.dataset.to); if (el) el.scrollIntoView(); }
    document.body.classList.remove("nav-open");
    $("#menu").setAttribute("aria-expanded", "false");
  });
  $("#menu").addEventListener("click", () => { const o = document.body.classList.toggle("nav-open"); $("#menu").setAttribute("aria-expanded", String(o)); });
  $("#scrim").addEventListener("click", () => { document.body.classList.remove("nav-open"); $("#menu").setAttribute("aria-expanded", "false"); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("nav-open")) $("#scrim").click(); });

  /* Highlight the section on screen in the sidebar */
  let spy;
  function watch() {
    if (spy) spy.disconnect();
    const links = new Map([...side.querySelectorAll("[data-to]")].map((a) => [a.dataset.to, a]));
    const seen = new Set();
    spy = new IntersectionObserver((ents) => {
      ents.forEach((en) => (en.isIntersecting ? seen.add(en.target.id) : seen.delete(en.target.id)));
      const order = [...links.keys()].filter((id) => seen.has(id));
      links.forEach((a) => a.removeAttribute("aria-current"));
      const sec = order.find((id) => id.startsWith("s-")), rule = order.find((id) => id.startsWith("t-"));
      if (sec) links.get(sec).setAttribute("aria-current", "location");
      if (rule && sec === "s-deep") links.get(rule).setAttribute("aria-current", "location");
    }, { rootMargin: "-80px 0px -55% 0px" });
    links.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });
  }

  /* ---------- pages ---------- */
  function home() {
    setColor(null); sidebar(null);
    const P = SUBJ[S];
    document.title = brand();
    const by = T.filter((t) => pyqOf(t.id).length).map((t) => ({ t, n: pyqOf(t.id).length, m: pyqOf(t.id).reduce((s, x) => s + x.marks, 0) })).sort((a, b) => b.m - a.m);
    const top = by[0], maxM = Math.max(...by.map((b) => b.m), 1), totalM = by.reduce((s, b) => s + b.m, 0);
    main.innerHTML = `
    <div class="hero band"><div class="wrap">
      <h1>${P.hero}</h1>
      <p>Each chapter builds the intuition first, then the exact rules GATE tests, a simulator you can poke, solved problems, real GATE questions and a quick self-check. Ride it in order the first time; later, jump straight to the chapter you are weak on.</p>
      <ol class="line">${T.map((t) => `<li style="--lc:${COLORS[t.color][0]}"><div class="rail"></div><a href="#${t.id}"><b>${t.name}</b><span class="what">${t.what}</span><span class="score">${scoreOf(t)}</span></a></li>`).join("")}</ol>
    </div></div>
    ${by.length ? `<div class="band"><div class="wrap">
      <h2>${top.t.name} carried the most ${P.short} marks in GATE ${span}</h2>
      <p class="mute">${Q.length} ${P.name} questions worth ${totalM} marks across ${papers()} papers, by chapter. Each chapter has its questions at the end; <a href="#${P.pyq}">see them all</a>.</p>
      <div class="bars">${by.map((b) => `<a href="#${b.t.id}" class="bar" style="--lc:${COLORS[b.t.color][0]}"><span>${b.t.name}</span><div><i style="width:${(b.m / maxM) * 100}%"></i></div><b>${b.m} marks</b><small>${b.n} question${b.n > 1 ? "s" : ""}</small></a>`).join("")}</div>
    </div></div>` : ""}
    <div class="band"><div class="wrap">
      <h2>How every chapter is laid out</h2>
      <div class="legend">
        <div style="--k:var(--red)"><h3>The big picture</h3><p>A plain-language picture and an analogy, so everything after it has something to hang on.</p></div>
        <div style="--k:var(--blue)"><h3>Concepts in depth</h3><p>Every subtopic answers what it is, why it exists, how it works and when it applies or breaks, with its formulas and the GATE questions that tested it. Listed in the sidebar.</p></div>
        <div style="--k:var(--amber)"><h3>Try it</h3><p>A simulator: change the inputs and watch the answer and every intermediate step change.</p></div>
        <div style="--k:var(--green)"><h3>Solved, GATE questions, traps, self-check</h3><p>Worked problems, real past questions with the official key and a full solution, the mistakes that cost marks, and a quick quiz. Scores stay in this browser.</p></div>
      </div>
      <p class="mute small">Syllabus: ${P.scope}. GATE questions come from the ${papers()} papers extracted into your gate-cs-2027 app (${span}), with the official answer keys; the solutions are ours. Solved problems are written in GATE style for practice.</p>
    </div></div>`;
    window.scrollTo(0, 0);
  }

  function allPyq() {
    setColor({ color: "ink" }); sidebar(null);
    document.title = "GATE questions · " + brand();
    const chap = T.filter((t) => pyqOf(t.id).length);
    main.innerHTML = `
    <div class="th band"><div class="wrap">
      <div class="kicker">Practice</div>
      <h1>Every ${SUBJ[S].short} question from GATE ${span}</h1>
      <p>${Q.length} questions from ${papers()} papers, with the official answer and a worked solution. Answer first, or open a solution straight away.</p>
    </div></div>
    <div class="band" style="padding-top:20px"><div class="wrap">
      <div class="row filters" role="group" aria-label="Filter by chapter" id="f-ch"><button class="on" data-v="">All chapters</button>${chap.map((t) => `<button data-v="${t.id}">${t.short || t.name} (${pyqOf(t.id).length})</button>`).join("")}</div>
      <div class="row filters" role="group" aria-label="Filter by paper" id="f-y" style="margin-top:8px"><button class="on" data-v="">All papers</button>${[...new Set(Q.map((x) => x.paper))].map((p) => `<button data-v="${p}">${paperName(p).replace("GATE ", "")}</button>`).join("")}</div>
      <div class="row" style="margin-top:16px"><span class="score-line" id="pq-score"></span><button id="pq-reset">Reset answers</button></div>
      <div class="quiz" id="pq" style="margin-top:12px"></div>
    </div></div>`;
    let ch = "", yr = "";
    const draw = () => {
      const items = Q.filter((x) => (!ch || x.topic === ch) && (!yr || x.paper === yr));
      questions($("#pq"), items.map(pyqItem), "pyq", $("#pq-score"));
    };
    const pick = (grp, set) => grp.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; grp.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); set(b.dataset.v); draw(); });
    pick($("#f-ch"), (v) => (ch = v)); pick($("#f-y"), (v) => (yr = v));
    $("#pq-reset").addEventListener("click", () => { store.set("pyq", {}); draw(); });
    draw();
    window.scrollTo(0, 0);
  }

  function pyqItem(x) {
    const chap = T.find((t) => t.id === x.topic);
    return { ...x, id: pyqId(x),
      head: `<b>${paperName(x.paper)}</b> · Q${x.n} · ${x.marks} mark${x.marks > 1 ? "s" : ""}${chap && location.hash === "#" + SUBJ[S].pyq ? ` · <a href="#${chap.id}">${chap.name}</a>` : ""}`,
      img: "pyq/" + pyqId(x) + ".webp" };
  }

  function topic(t) {
    setColor(t);
    document.title = t.name + " · " + brand();
    const H = "#" + SUBJ[S].home;
    const i = T.indexOf(t), prev = T[i - 1], next = T[i + 1], pq = pyqOf(t.id);
    const secs = [
      ["idea", "The big picture", t.idea],
      ["deep", "Concepts in depth", t.deep && deepHTML(t)],
      ["try", "Try it", t.sim && t.sim.html],
      ["solved", "Solved problems", t.examples && t.examples.map(exHTML).join("")],
      ["gate", `GATE questions (${pq.length})`, pq.length && `<p class="mute">${pq.length} question${pq.length > 1 ? "s" : ""} on this chapter from GATE ${span}, with the official answer. Try it before opening the solution. <a href="#${SUBJ[S].pyq}">All ${SUBJ[S].short} questions</a></p><div class="row" style="margin-bottom:10px"><span class="score-line" id="gq-score"></span></div><div class="quiz" id="gq"></div>`],
      ["traps", "Traps", t.traps && `<div class="traps">${t.traps.map((x) => `<div class="trap"><b>${x[0]}</b>${x[1]}</div>`).join("")}</div>`],
      ...(t.extra || []),
      ["check", "Self-check", t.quiz && `<div class="quiz" id="quiz"></div><div class="row" style="margin-top:16px"><span class="score-line" id="qscore"></span><button id="qreset">Reset answers</button></div>`],
    ].filter((s) => s[2]);
    sidebar(t, secs);
    main.innerHTML = `
    <div class="th band"><div class="wrap">
      <div class="kicker">Chapter ${i + 1} of ${T.length}</div>
      <h1>${t.name}</h1>
      <p>${t.what}</p>
      <ol class="mini">${T.map((x, j) => `<li class="${j <= i ? "here" : ""}"><a href="#${x.id}" aria-label="${x.name}"></a></li>`).join("")}</ol>
    </div></div>
    <div class="band" style="padding-top:0"><div class="wrap">
      ${secs.map((s) => `<section class="s" id="s-${s[0]}"><h2>${s[1]}</h2>${s[2]}</section>`).join("")}
      <div class="pager">${prev ? `<a href="#${prev.id}">&larr; ${prev.name}</a>` : `<a href="${H}">&larr; Overview</a>`}${next ? `<a href="#${next.id}">${next.name} &rarr;</a>` : `<a href="${H}">Overview &rarr;</a>`}</div>
    </div></div>`;
    if (t.sim && t.sim.init) try { t.sim.init($("#s-try")); } catch (e) { $("#s-try").insertAdjacentHTML("beforeend", `<p class="badline">Simulator failed to start: ${String(e.message).replace(/</g, "&lt;")}</p>`); }
    if (pq.length) questions($("#gq"), pq.map(pyqItem), "pyq", $("#gq-score"));
    if (t.quiz) {
      const draw = () => questions($("#quiz"), t.quiz, "quiz:" + t.id, $("#qscore"));
      $("#qreset").addEventListener("click", () => { store.set("quiz:" + t.id, {}); draw(); });
      draw();
    }
    watch();
    window.scrollTo(0, 0);
  }

  /* Concepts in depth: one block per subtopic answering what / why / how / when.
     subtopic: {name, what, why, how, when, f? (formula block), gate? (ids of PYQs that test it)} */
  function deepHTML(t) {
    const asked = (ids) => ids.map((id) => Q.find((x) => pyqId(x) === id)).filter(Boolean)
      .map((x) => `<a href="#${x.topic}" data-q="${pyqId(x)}">${paperName(x.paper)} Q${x.n}${x.topic !== t.id ? ` (${T.find((c) => c.id === x.topic).short})` : ""}</a>`).join(", ");
    return `<p class="mute">Each subtopic answers four questions: <b>what</b> it is, <b>why</b> it exists, <b>how</b> it works, and <b>when</b> it applies, fails or is the right choice. The subtopics build on each other, so read them in order the first time.</p>` +
      t.deep.map((d, k) => `<article class="st" id="t-${k}">
        <h3><span>${k + 1}</span>${d.name}</h3>
        <dl class="wh">
          <dt>What</dt><dd>${d.what}</dd>
          <dt>Why</dt><dd>${d.why}</dd>
          <dt>How</dt><dd>${d.how}</dd>
          <dt>When</dt><dd>${d.when}</dd>
        </dl>
        ${d.f ? `<div class="f">${d.f}</div>` : ""}
        ${d.gate && d.gate.length ? `<p class="asked"><b>Asked in GATE:</b> ${asked(d.gate)}</p>` : ""}
      </article>`).join("");
  }
  main.addEventListener("click", (e) => {
    const a = e.target.closest("[data-q]");
    if (!a) return;
    if (!document.getElementById("q-" + a.dataset.q)) { pendingQ = a.dataset.q; return; } // other chapter: navigate, then scroll
    e.preventDefault();
    flashQ(a.dataset.q);
  });
  let pendingQ = null;
  function flashQ(id) {
    const el = document.getElementById("q-" + id);
    if (el) { el.scrollIntoView(); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600); }
  }

  function exHTML(x) {
    return `<details class="ex"><summary>${x.title}</summary><div class="q">${x.q}</div><ol class="steps">${x.steps.map((s) => `<li>${s}</li>`).join("")}</ol><p class="ans">Answer: ${x.ans}</p></details>`;
  }

  /* ---------- question engine ----------
     item: {type: mcq|msq|nat, q, opts?, ans (index | [indexes] | number), tol?, alt?, why? | steps?, head?, img?, note?, id?}
     Results are saved under storeKey, by item id (or position). */
  function questions(box, items, storeKey, scoreEl) {
    const key = (x, k) => x.id || k;
    const score = () => {
      const s = store.get(storeKey), ids = items.map(key);
      const tried = ids.filter((id) => id in s).length, right = ids.filter((id) => s[id]).length;
      if (scoreEl) scoreEl.textContent = tried ? `${right} of ${items.length} right (${tried} tried)` : `${items.length} question${items.length === 1 ? "" : "s"}`;
    };
    const L = (j) => String.fromCharCode(65 + j);
    box.innerHTML = items.length ? items.map((x, k) => `<div class="qq" data-k="${k}"${x.id ? ` id="q-${x.id}"` : ""}>
      <div class="tag">${x.head ? x.head + " · " : ""}${x.type === "mcq" ? "One correct" : x.type === "msq" ? "One or more correct" : "Numerical answer"}</div>
      <div class="q">${x.q}</div>
      ${x.type === "nat" ? `<div class="row"><input type="number" step="any" id="nat-${storeKey.replace(/\W/g, "")}-${key(x, k)}" aria-label="Your answer"><button class="pri" data-act="check">Check</button>${x.steps ? `<button data-act="show">Show solution</button>` : ""}</div>`
        : `<div class="opts">${x.opts.map((o, j) => `<button data-j="${j}">${L(j)}. ${o}</button>`).join("")}</div><div class="row">${x.type === "msq" ? `<button class="pri" data-act="check">Check</button>` : ""}${x.steps ? `<button data-act="show">Show solution</button>` : ""}</div>`}
      <div class="fbx"></div>
      ${x.img ? `<details class="orig"><summary>Original question</summary><img loading="lazy" src="${x.img}" alt="Original GATE question ${x.head ? x.head.replace(/<[^>]+>/g, "") : ""}"></details>` : ""}
    </div>`).join("") : `<p class="mute">No questions match these filters.</p>`;
    const ansText = (x) => (x.type === "nat" ? x.range ? `${x.ans} (official key accepts ${x.range[0]} to ${x.range[1]})` : (x.tol && x.tol >= 0.01 ? `${x.ans} (accepted ${+(x.ans - x.tol).toFixed(2)} to ${+(x.ans + x.tol).toFixed(2)})` : x.ans) : (x.type === "mcq" ? [x.ans] : x.ans).map(L).join(", "));
    const explain = (x) => (x.steps ? `<ol class="steps">${x.steps.map((s) => `<li>${s}</li>`).join("")}</ol>` : " " + x.why) + (x.note ? `<p class="small mute">${x.note}</p>` : "");
    const mark = (el, x) => {
      if (x.type === "nat") return;
      const want = x.type === "mcq" ? [x.ans] : x.ans;
      el.querySelectorAll(".opts button").forEach((b) => b.classList.toggle("right", want.includes(+b.dataset.j)));
    };
    const judge = (el, x, k) => {
      let right;
      const btns = [...el.querySelectorAll(".opts button")];
      if (x.type === "nat") {
        const v = parseFloat(el.querySelector("input").value);
        if (Number.isNaN(v)) return;
        right = x.range ? v >= x.range[0] - 1e-9 && v <= x.range[1] + 1e-9 : Math.abs(v - x.ans) <= (x.tol || 0) + 1e-9;
      } else {
        const sel = btns.filter((b) => b.classList.contains("sel")).map((b) => +b.dataset.j);
        if (!sel.length) return;
        const same = (want) => sel.length === want.length && sel.every((j) => want.includes(j));
        const want = x.type === "mcq" ? [x.ans] : x.ans;
        right = same(want) || (x.alt || []).some(same);
        btns.forEach((b) => { const j = +b.dataset.j; b.classList.toggle("right", want.includes(j)); b.classList.toggle("wrong", !want.includes(j) && sel.includes(j)); });
      }
      const s = store.get(storeKey); s[key(x, k)] = right; store.set(storeKey, s); score();
      el.querySelector(".fbx").innerHTML = `<div class="fb ${right ? "r" : "w"}"><b>${right ? "Right." : "Not quite."} ${x.head ? "Official answer" : "Answer"}: ${ansText(x)}.</b>${explain(x)}</div>`;
    };
    box.onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const el = b.closest(".qq"), k = +el.dataset.k, x = items[k];
      if (b.dataset.act === "check") return judge(el, x, k);
      if (b.dataset.act === "show") { mark(el, x); el.querySelector(".fbx").innerHTML = `<div class="fb"><b>${x.head ? "Official answer" : "Answer"}: ${ansText(x)}.</b>${explain(x)}</div>`; return; }
      if (b.dataset.j === undefined) return;
      if (x.type === "mcq") { el.querySelectorAll(".opts button").forEach((o) => o.classList.remove("sel", "right", "wrong")); b.classList.add("sel"); judge(el, x, k); }
      else { el.querySelectorAll(".opts button").forEach((o) => o.classList.remove("right", "wrong")); b.classList.toggle("sel"); el.querySelector(".fbx").innerHTML = ""; }
    };
    box.onkeydown = (e) => { if (e.key === "Enter" && e.target.matches("input")) { const el = e.target.closest(".qq"); judge(el, items[+el.dataset.k], +el.dataset.k); } };
    score();
  }

  function route() {
    const id = location.hash.slice(1);
    const t = ALL.find((x) => x.id === id);
    const s = t ? t.subject : Object.keys(SUBJ).find((k) => SUBJ[k].home === id || SUBJ[k].pyq === id) || "os";
    use(s);
    const years = [...new Set(Q.map((x) => x.paper.slice(0, 4)))].sort();
    span = years.length ? years[0] + "–" + years[years.length - 1] : "";
    subjBar();
    document.body.classList.remove("nav-open");
    if (spy) spy.disconnect();
    if (id === SUBJ[s].pyq) allPyq(); else t ? topic(t) : home();
    if (pendingQ) { flashQ(pendingQ); pendingQ = null; }
  }
  window.addEventListener("hashchange", route);
  route();
}
