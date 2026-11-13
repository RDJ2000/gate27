/** Subject and topic tree. `in2027: false` marks topics removed from the 2027 syllabus. */
export interface TopicDef {
  name: string;
  in2027: boolean;
}
export interface SubjectDef {
  name: string;
  topics: TopicDef[];
}

const t = (names: string, in2027 = true): TopicDef[] =>
  names.split(",").map((n) => ({ name: n.trim(), in2027 }));

export const SUBJECTS: SubjectDef[] = [
  {
    name: "Aptitude",
    topics: t("Verbal ability, Numerical ability, Data interpretation, Logical reasoning, Spatial reasoning"),
  },
  {
    name: "Discrete maths",
    topics: t("Propositional logic, First-order logic, Sets and relations, Functions, Graph theory, Combinatorics, Groups and lattices, Recurrence relations"),
  },
  {
    name: "Engineering maths",
    topics: t("Linear algebra, Probability, Statistics, Calculus, Numerical methods"),
  },
  {
    name: "Programming and DS",
    topics: t("C basics and arrays, Pointers, Recursion, Stacks, Queues, Linked lists, Trees, BSTs, Heaps, Graphs, Hashing tables, Output tracing"),
  },
  {
    name: "Algorithms",
    topics: t("Complexity, Recurrences, Sorting, Searching, Hashing, Greedy, Divide and conquer, Dynamic programming, Graph algorithms"),
  },
  {
    name: "Operating system",
    topics: t("Processes, Scheduling, Synchronization, Deadlock, Memory management, Virtual memory, File systems, I/O and disk scheduling"),
  },
  {
    name: "Databases",
    topics: t("ER model, Relational model, Relational algebra, SQL, Normalization, Indexing, Transactions and concurrency"),
  },
  {
    name: "Networks",
    topics: [
      ...t("Layering, Switching, Data link, IPv4 and CIDR, Routing, TCP, DNS, HTTP, Network security"),
      ...t("UDP, ARP, DHCP, ICMP, SMTP, FTP, Email, Flooding", false),
    ],
  },
  {
    name: "Computer organization",
    topics: [
      ...t("Addressing modes, ALU and number representation, Control unit, I/O interface, Cache, Memory hierarchy, Pipelining, Instruction formats"),
      ...t("Magnetic disk", false),
    ],
  },
  {
    name: "Digital logic",
    topics: t("K-maps, Tabular method, Boolean algebra, Combinational circuits, Sequential circuits, Number representation"),
  },
  {
    name: "Theory of computation",
    topics: t("Finite automata, Regular expressions, Regular language properties, CFG, PDA, Turing machines, Undecidability"),
  },
  {
    name: "Compilers",
    topics: t("Lexical analysis, Parsing, Syntax-directed translation, Intermediate code, Optimization, Data flow, Runtime environments"),
  },
];

export const subjectNames = SUBJECTS.map((s) => s.name);

export function topicsOf(subject: string): TopicDef[] {
  return SUBJECTS.find((s) => s.name === subject)?.topics ?? [];
}

export function isValidTag(subject: string | null | undefined, topic: string | null | undefined): boolean {
  if (!subject) return !topic;
  const s = SUBJECTS.find((x) => x.name === subject);
  if (!s) return false;
  return !topic || s.topics.some((x) => x.name === topic);
}

/** Topic removed from the 2027 syllabus? Unknown topics count as in syllabus. */
export function inSyllabus2027(subject: string | null | undefined, topic: string | null | undefined): boolean {
  if (!subject || !topic) return true;
  return topicsOf(subject).find((x) => x.name === topic)?.in2027 ?? true;
}

/** User overrides of the 2027 flag, keyed "Subject|Topic". Stored in the settings document. */
export type SyllabusOverrides = Record<string, boolean>;
export const overrideKey = (subject: string, topic: string) => `${subject}|${topic}`;

/** In syllabus after applying the user's overrides; unknown topics count as in syllabus. */
export function effectiveIn2027(subject: string | null | undefined, topic: string | null | undefined, overrides: SyllabusOverrides = {}): boolean {
  if (!subject || !topic) return true;
  const o = overrides[overrideKey(subject, topic)];
  return o !== undefined ? o : inSyllabus2027(subject, topic);
}

export interface TagOption {
  subject: string;
  topic: string | null;
  label: string;
  in2027: boolean;
}

/** Flat list for the keyboard tag picker: every subject, then every subject/topic pair. */
export function tagOptions(): TagOption[] {
  const out: TagOption[] = [];
  for (const s of SUBJECTS) {
    out.push({ subject: s.name, topic: null, label: s.name, in2027: true });
    for (const tp of s.topics) out.push({ subject: s.name, topic: tp.name, label: `${s.name} · ${tp.name}`, in2027: tp.in2027 });
  }
  return out;
}

/** Every query word must appear in the label (case-insensitive). Prefix matches rank first. */
export function filterTagOptions(query: string, options = tagOptions()): TagOption[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return options;
  const scored: [number, TagOption][] = [];
  for (const o of options) {
    const hay = o.label.toLowerCase();
    if (!words.every((w) => hay.includes(w))) continue;
    const starts = words.filter((w) => hay.split(/[\s·]+/).some((tok) => tok.startsWith(w))).length;
    scored.push([-starts * 10 + o.label.length / 100, o]);
  }
  return scored.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
