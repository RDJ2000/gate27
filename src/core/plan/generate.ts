/**
 * Pure generator for the 85-day plan (13 Nov 2026 to 5 Feb 2027).
 * Dates are plain yyyy-mm-dd strings (Asia/Kolkata calendar days), computed in UTC to avoid DST/timezone drift.
 */

export const PLAN_START = "2026-11-13";
export const PLAN_END = "2027-02-05";
export const PLAN_DAYS = 85;

export const S = {
  PDS: "Programming and DS",
  ALG: "Algorithms",
  OS: "Operating system",
  DB: "Databases",
  DL: "Digital logic",
  COA: "Computer organization",
  TOC: "Theory of computation",
  NET: "Networks",
  CD: "Compilers",
  DM: "Discrete maths",
  EM: "Engineering maths",
  APT: "Aptitude",
} as const;

export type SittingKind = "topicDrill" | "sprint" | "weeklyTest" | "fullPaper" | "subjectTest" | "resolve" | "mixedSprint";

export interface SittingSpec {
  slot: 1 | 2;
  kind: SittingKind;
  label: string;
  n: number; // questions (65 for full papers)
  minutes: number;
  subject?: string;
  topics?: string[];
  mathsTopic?: string; // for Engineering maths sprints
  paperId?: string; // full paper, or the paper whose mistakes are re-solved
  weakest?: 1 | 2; // resolved at run time from baseline / error log
}

export interface PlanDay {
  day: number;
  date: string;
  dow: string;
  phase: 1 | 2 | 3 | 4;
  block?: number;
  fixed: boolean; // a full-paper day (or admit-card day): never moved by roll-forward
  study: { title: string; subject?: string; topics?: string[]; weakest?: 1 };
  sittings: SittingSpec[];
  errorLogTask: string;
}

export const PAPERS = [
  "2017-set1", "2017-set2", "2018", "2019", "2020", "2021-set1", "2021-set2", "2022",
  "2023", "2024-cs1", "2024-cs2", "2025-cs1", "2025-cs2", "2026-cs1", "2026-cs2",
] as const;

export const paperLabel = (id: string) =>
  id.replace("-set", " Set ").replace("-cs", " CS-").toUpperCase().replace("SET", "Set");

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const dowOf = (date: string) => DOW[new Date(`${date}T00:00:00Z`).getUTCDay()];

interface P1 {
  subject: string;
  /** Human label, e.g. "pointers, recursion". */
  label: string;
  /** Syllabus topic names this day covers (what drills filter on). */
  topics: string[];
  block: number;
  testScope?: string; // Sunday weekly test scope label
}

/** Plan wording to the syllabus topic names used on questions. */
const SYL: Record<string, string[]> = {
  "pointers, recursion": ["Pointers", "Recursion"],
  "stacks, queues": ["Stacks", "Queues"],
  "linked lists": ["Linked lists"],
  trees: ["Trees"],
  BSTs: ["BSTs"],
  heaps: ["Heaps"],
  "pointers, recursion, stacks, queues, linked lists, trees, BSTs, heaps": ["Pointers", "Recursion", "Stacks", "Queues", "Linked lists", "Trees", "BSTs", "Heaps"],
  "complexity, recurrences": ["Complexity", "Recurrences"],
  "sorting, searching": ["Sorting", "Searching"],
  hashing: ["Hashing"],
  greedy: ["Greedy"],
  "divide and conquer": ["Divide and conquer"],
  "dynamic programming": ["Dynamic programming"],
  "graph algorithms": ["Graph algorithms"],
  processes: ["Processes"],
  scheduling: ["Scheduling"],
  synchronization: ["Synchronization"],
  deadlock: ["Deadlock"],
  "memory management": ["Memory management"],
  "virtual memory": ["Virtual memory"],
  "file systems": ["File systems"],
  "ER, relational model, algebra": ["ER model", "Relational model", "Relational algebra"],
  "SQL, normalization": ["SQL", "Normalization"],
  "indexing, transactions": ["Indexing", "Transactions and concurrency"],
  "K-maps, tabular method": ["K-maps", "Tabular method"],
  "combinational circuits": ["Combinational circuits"],
  "sequential circuits": ["Sequential circuits"],
  "number representation": ["Number representation"],
  "addressing modes, ALU": ["Addressing modes", "ALU and number representation"],
  "control unit, I/O": ["Control unit", "I/O interface"],
  "cache and memory hierarchy, pipelining": ["Cache", "Memory hierarchy", "Pipelining"],
  "DFA, NFA": ["Finite automata"],
  "minimization, regular expressions": ["Finite automata", "Regular expressions"],
  "regular-language properties, pumping lemma": ["Regular language properties"],
  "regular languages mixed practice": ["Finite automata", "Regular expressions", "Regular language properties"],
  CFG: ["CFG"],
  PDA: ["PDA"],
  "Turing machines, undecidability": ["Turing machines", "Undecidability"],
  "layering, switching": ["Layering", "Switching"],
  "data link": ["Data link"],
  "IPv4 and CIDR, routing": ["IPv4 and CIDR", "Routing"],
  "TCP, DNS, HTTP": ["TCP", "DNS", "HTTP"],
  "lexical analysis": ["Lexical analysis"],
  parsing: ["Parsing"],
  "syntax-directed translation, intermediate code": ["Syntax-directed translation", "Intermediate code"],
  "optimization, data flow": ["Optimization", "Data flow"],
  "lexical analysis, parsing, SDT, intermediate code, optimization, data flow": ["Lexical analysis", "Parsing", "Syntax-directed translation", "Intermediate code", "Optimization", "Data flow"],
};

const t = (subject: string, block: number, label: string, testScope?: string): P1 => {
  const topics = SYL[label];
  if (!topics) throw new Error(`No syllabus topics for plan label "${label}"`);
  return { subject, block, label, topics, testScope };
};

// Phase 1 study map (13 Nov to 29 Dec). 30 Dec is catch-up and 31 Dec is a full paper.
const PHASE1: Record<string, P1> = {
  "2026-11-13": t(S.PDS, 1, "pointers, recursion"),
  "2026-11-14": t(S.PDS, 1, "stacks, queues"),
  "2026-11-15": t(S.PDS, 1, "linked lists", "pointers to linked lists"),
  "2026-11-16": t(S.PDS, 1, "trees"),
  "2026-11-17": t(S.PDS, 1, "BSTs"),
  "2026-11-18": t(S.PDS, 1, "heaps"),
  "2026-11-19": t(S.PDS, 1, "pointers, recursion, stacks, queues, linked lists, trees, BSTs, heaps"),
  "2026-11-20": t(S.ALG, 2, "complexity, recurrences"),
  "2026-11-21": t(S.ALG, 2, "sorting, searching"),
  "2026-11-22": t(S.ALG, 2, "hashing", "complexity to hashing"),
  "2026-11-23": t(S.ALG, 2, "greedy"),
  "2026-11-24": t(S.ALG, 2, "divide and conquer"),
  "2026-11-25": t(S.ALG, 2, "dynamic programming"),
  "2026-11-26": t(S.ALG, 2, "graph algorithms"),
  "2026-11-27": t(S.OS, 3, "processes"),
  "2026-11-28": t(S.OS, 3, "scheduling"),
  "2026-11-29": t(S.OS, 3, "synchronization", "processes to synchronization"),
  "2026-11-30": t(S.OS, 3, "deadlock"),
  "2026-12-01": t(S.OS, 3, "memory management"),
  "2026-12-02": t(S.OS, 3, "virtual memory"),
  "2026-12-03": t(S.OS, 3, "file systems"),
  "2026-12-04": t(S.DB, 4, "ER, relational model, algebra"),
  "2026-12-05": t(S.DB, 4, "SQL, normalization"),
  "2026-12-06": t(S.DB, 4, "indexing, transactions", "all of Databases"),
  "2026-12-07": t(S.DL, 4, "K-maps, tabular method"),
  "2026-12-08": t(S.DL, 4, "combinational circuits"),
  "2026-12-09": t(S.DL, 4, "sequential circuits"),
  "2026-12-10": t(S.DL, 4, "number representation"),
  "2026-12-11": t(S.COA, 5, "addressing modes, ALU"),
  "2026-12-12": t(S.COA, 5, "control unit, I/O"),
  "2026-12-13": t(S.COA, 5, "cache and memory hierarchy, pipelining", "all of Computer organization"),
  "2026-12-14": t(S.TOC, 5, "DFA, NFA"),
  "2026-12-15": t(S.TOC, 5, "minimization, regular expressions"),
  "2026-12-16": t(S.TOC, 5, "regular-language properties, pumping lemma"),
  "2026-12-17": t(S.TOC, 5, "regular languages mixed practice"),
  "2026-12-18": t(S.TOC, 6, "CFG"),
  "2026-12-19": t(S.TOC, 6, "PDA"),
  "2026-12-20": t(S.TOC, 6, "Turing machines, undecidability", "all of Theory of computation"),
  "2026-12-21": t(S.NET, 6, "layering, switching"),
  "2026-12-22": t(S.NET, 6, "data link"),
  "2026-12-23": t(S.NET, 6, "IPv4 and CIDR, routing"),
  "2026-12-24": t(S.NET, 6, "TCP, DNS, HTTP"),
  "2026-12-25": t(S.CD, 7, "lexical analysis"),
  "2026-12-26": t(S.CD, 7, "parsing"),
  "2026-12-27": t(S.CD, 7, "syntax-directed translation, intermediate code", "lexical analysis to intermediate code"),
  "2026-12-28": t(S.CD, 7, "optimization, data flow"),
  "2026-12-29": t(S.CD, 7, "lexical analysis, parsing, SDT, intermediate code, optimization, data flow"),
};

const MATHS: { subject: string; label: string; mathsTopic?: string }[] = [
  { subject: S.DM, label: "Discrete maths" },
  { subject: S.EM, label: "Linear algebra", mathsTopic: "Linear algebra" },
  { subject: S.EM, label: "Probability", mathsTopic: "Probability" },
  { subject: S.EM, label: "Calculus", mathsTopic: "Calculus" },
];

const P2_SUBJECT: Record<string, string> = {
  "2027-01-01": S.PDS, "2027-01-02": S.ALG, "2027-01-04": S.OS, "2027-01-05": S.DB, "2027-01-06": S.NET,
  "2027-01-08": S.COA, "2027-01-09": S.DL, "2027-01-11": S.TOC, "2027-01-12": S.CD,
};
const P2_FULL: Record<string, string> = {
  "2027-01-03": "2017-set2", "2027-01-07": "2018", "2027-01-10": "2019", "2027-01-13": "2026-cs1",
};
const P2_SITTING2: Record<string, SittingSpec> = {
  "2027-01-01": resolve("2017-set1"),
  "2027-01-02": sprint(S.DM, "Discrete maths"),
  "2027-01-04": resolve("2017-set2"),
  "2027-01-05": sprint(S.APT, "Aptitude"),
  "2027-01-06": sprint(S.EM, "Engineering maths"),
  "2027-01-08": resolve("2018"),
  "2027-01-09": sprint(S.APT, "Aptitude"),
  "2027-01-11": resolve("2019"),
  "2027-01-12": sprint(S.DM, "Discrete and engineering maths"),
};
const P3_PAPERS = [
  "2020", "2021-set1", "2021-set2", "2022", "2023", "2024-cs1", "2024-cs2", "2025-cs1", "2025-cs2", "2026-cs2",
];

function sprint(subject: string, label: string, mathsTopic?: string): SittingSpec {
  return { slot: 2, kind: "sprint", label: `Sprint: ${label}`, n: 10, minutes: 25, subject, mathsTopic };
}
function resolve(paperId: string, slot: 1 | 2 = 2): SittingSpec {
  return { slot, kind: "resolve", label: `Re-solve ${paperLabel(paperId)} mistakes`, n: 15, minutes: 40, paperId };
}
function full(paperId: string, label = `Full paper ${paperLabel(paperId)}`): SittingSpec {
  return { slot: 1, kind: "fullPaper", label, n: 65, minutes: 180, paperId };
}

export function generatePlan(): PlanDay[] {
  const days: PlanDay[] = [];
  let mathsIdx = 0;
  const p3Start = "2027-01-15";

  for (let i = 0; i < PLAN_DAYS; i++) {
    const date = addDays(PLAN_START, i);
    const dow = dowOf(date);
    const base = { day: i + 1, date, dow };
    let d: PlanDay;

    if (date <= "2026-12-31") {
      const p1 = PHASE1[date];
      const common = { ...base, phase: 1 as const, errorLogTask: "Log cause and one-line fix for every wrong or skipped question from today" };
      if (date === "2026-11-14") {
        d = { ...common, block: 1, fixed: true, study: { title: `${p1.subject}: ${p1.label} (light)`, subject: p1.subject, topics: p1.topics },
          sittings: [full("2026-cs1", "Baseline full paper 2026 CS-1")] };
      } else if (date === "2026-12-31") {
        d = { ...common, block: 7, fixed: true, study: { title: "Light: formula sheet skim" }, sittings: [full("2017-set1")] };
      } else {
        const catchUp = date === "2026-12-30";
        const s1: SittingSpec = catchUp
          ? { slot: 1, kind: "topicDrill", label: "Drill: weakest subject", n: 20, minutes: 55, weakest: 1 }
          : p1.testScope
            ? { slot: 1, kind: "weeklyTest", label: `Weekly test: ${p1.subject} (${p1.testScope})`, n: 30, minutes: 90, subject: p1.subject, topics: topicsSoFar(p1.subject, date) }
            : { slot: 1, kind: "topicDrill", label: `Drill: ${p1.label}`, n: 20, minutes: 55, subject: p1.subject, topics: p1.topics };
        const s2 = dow === "Wed" ? sprint(S.APT, "Aptitude") : (() => {
          const m = MATHS[mathsIdx++ % MATHS.length];
          return sprint(m.subject, m.label, m.mathsTopic);
        })();
        d = { ...common, block: catchUp ? 7 : p1.block, fixed: false,
          study: catchUp ? { title: "Catch-up: weakest subject from the error log", weakest: 1 } : { title: `${p1.subject}: ${p1.label}`, subject: p1.subject, topics: p1.topics },
          sittings: [s1, s2] };
      }
    } else if (date <= "2027-01-14") {
      const common = { ...base, phase: 2 as const, errorLogTask: "Log cause and one-line fix for every wrong or skipped question from today" };
      if (P2_FULL[date]) {
        d = { ...common, fixed: true, study: { title: "Light: skim notes for weakest topics" }, sittings: [full(P2_FULL[date], P2_FULL[date] === "2026-cs1" ? "Second attempt 2026 CS-1" : undefined)] };
      } else if (date === "2027-01-14") {
        d = { ...common, fixed: false, study: { title: "Review the weakest two subjects against the error log", weakest: 1 },
          sittings: [
            { slot: 1, kind: "subjectTest", label: "Subject tests: weakest two (15 questions each)", n: 30, minutes: 90, weakest: 2 },
            resolve("2026-cs1"),
          ] };
      } else {
        const subj = P2_SUBJECT[date];
        d = { ...common, fixed: false, study: { title: `Revise ${subj}: notes and error log`, subject: subj },
          sittings: [{ slot: 1, kind: "subjectTest", label: `Subject test: ${subj}`, n: 30, minutes: 90, subject: subj }, P2_SITTING2[date]] };
      }
    } else if (date <= "2027-02-02") {
      const common = { ...base, phase: 3 as const, errorLogTask: "Log cause and one-line fix for every wrong or skipped question from today" };
      const offset = i - PLAN_START_TO(p3Start);
      if (offset % 2 === 0) {
        d = { ...common, fixed: true, study: { title: "Light: formula sheet skim" }, sittings: [full(P3_PAPERS[offset / 2])] };
      } else {
        const prev = P3_PAPERS[(offset - 1) / 2];
        d = { ...common, fixed: false, study: { title: "Weakest-subject notes and error log", weakest: 1 },
          sittings: [
            resolve(prev, 1),
            { slot: 2, kind: "sprint", label: "Sprint: weakest subject", n: 12, minutes: 30, weakest: 1 },
          ] };
      }
    } else if (date === "2027-02-03") {
      d = { ...base, phase: 4, fixed: false, errorLogTask: "Log remaining mistakes from today's re-solve", study: { title: "Short notes review" },
        sittings: [resolve("2026-cs2", 1)] };
    } else if (date === "2027-02-04") {
      d = { ...base, phase: 4, fixed: false, errorLogTask: "Log mistakes from today's sprint", study: { title: "Light reading: formula sheet and error-log fixes" },
        sittings: [{ slot: 1, kind: "mixedSprint", label: "Mixed sprint", n: 15, minutes: 35 }] };
    } else {
      d = { ...base, phase: 4, fixed: true, errorLogTask: "Skim the top error-log fixes (no new questions)", study: { title: "Admit card, travel and centre check; sleep early" }, sittings: [] };
    }
    days.push(d);
  }
  return days;
}

/** Topics of a subject scheduled on or before `date` in Phase 1 (scope of a Sunday weekly test). */
function topicsSoFar(subject: string, date: string): string[] {
  const out: string[] = [];
  for (const [d, p] of Object.entries(PHASE1)) {
    if (d <= date && p.subject === subject) for (const x of p.topics) if (!out.includes(x)) out.push(x);
  }
  return out;
}

function PLAN_START_TO(date: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${PLAN_START}T00:00:00Z`)) / 86400000);
}

/** Today's calendar date in the given IANA timezone, as yyyy-mm-dd. */
export function todayIn(tz = "Asia/Kolkata", now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
