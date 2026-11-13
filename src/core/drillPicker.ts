import { UNSEEN_UNTIL } from "./papers";

/** A question that is marked, keyed and on a paper that is linked on this device. */
export interface Candidate {
  qid: string;
  paperId: string;
  number: number;
  subject: string | null;
  topic: string | null;
  inSyllabus2027: boolean;
  /** Times it appeared in a submitted sitting, and when last. */
  servedCount: number;
  lastServedAt: number | null;
}

/** Is this paper allowed in drills on `today` (YYYY-MM-DD)? 2023-2026 papers stay unseen until their date has passed. */
export function paperUnlocked(paperId: string, today: string): boolean {
  const until = UNSEEN_UNTIL[paperId];
  return !until || today >= until;
}

export interface PickOptions {
  n: number;
  subject?: string | null;
  /** Several subjects at once (for example the two weakest). Used instead of `subject` when given. */
  subjects?: string[];
  topics?: string[];
  /** Ignore the unseen-paper lock (the caller has warned the user). */
  includeLocked?: boolean;
  includeOutOfSyllabus?: boolean;
  today: string;
  /** Papers linked on this device. Questions from other papers are never picked. */
  linkedPaperIds: string[];
  seed?: number | string;
}

export interface PickResult {
  qids: string[];
  requested: number;
  poolSize: number;
  /** Plain-language remarks for the user: repeats, top-ups, locked papers, a thin pool. */
  notes: string[];
  lockedExcluded: string[];
  fromTopics: number;
  toppedUp: number;
  repeats: number;
}

function hashSeed(s: string | number): number {
  const str = String(s);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) (h ^= str.charCodeAt(i)), (h = Math.imul(h, 16777619));
  return h >>> 0;
}
/** Small deterministic PRNG so picks are reproducible in tests. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick questions for a drill. Preference: never served before, then least recently served; ties broken randomly.
 * If the requested topics run short it tops up from the same subject, then reports what it could not fill.
 */
export function pickDrill(all: Candidate[], o: PickOptions): PickResult {
  const rnd = mulberry32(hashSeed(o.seed ?? Math.random()));
  const notes: string[] = [];
  const linked = new Set(o.linkedPaperIds);

  const lockedExcluded = new Set<string>();
  let pool = all.filter((c) => {
    if (!linked.has(c.paperId)) return false;
    if (!o.includeLocked && !paperUnlocked(c.paperId, o.today)) {
      lockedExcluded.add(c.paperId);
      return false;
    }
    if (!o.includeOutOfSyllabus && !c.inSyllabus2027) return false;
    return true;
  });
  if (lockedExcluded.size) notes.push(`Left out ${[...lockedExcluded].sort().join(", ")} (kept unseen until their full-paper date).`);
  if (o.includeLocked) notes.push("Locked papers are included: questions from a paper you have not sat yet will be seen early.");

  if (o.subjects?.length) pool = pool.filter((c) => c.subject !== null && o.subjects!.includes(c.subject));
  else if (o.subject) pool = pool.filter((c) => c.subject === o.subject);
  const subjectPool = pool;

  const order = (list: Candidate[]) =>
    list
      .map((c) => ({ c, r: rnd() }))
      .sort((a, b) => (a.c.servedCount > 0 ? 1 : 0) - (b.c.servedCount > 0 ? 1 : 0) || (a.c.lastServedAt ?? 0) - (b.c.lastServedAt ?? 0) || a.r - b.r)
      .map((x) => x.c);

  const wanted = o.topics?.length ? new Set(o.topics) : null;
  const primary = order(wanted ? subjectPool.filter((c) => c.topic && wanted.has(c.topic)) : subjectPool);
  const chosen: Candidate[] = primary.slice(0, o.n);
  let toppedUp = 0;
  if (wanted && chosen.length < o.n) {
    const have = new Set(chosen.map((c) => c.qid));
    const rest = order(subjectPool.filter((c) => !have.has(c.qid)));
    const extra = rest.slice(0, o.n - chosen.length);
    toppedUp = extra.length;
    chosen.push(...extra);
    if (toppedUp) notes.push(`Only ${primary.length} question(s) on the chosen topic(s); topped up ${toppedUp} from the rest of ${o.subject ?? "the subject"}.`);
  }
  if (chosen.length < o.n) notes.push(`Pool is low: only ${chosen.length} of ${o.n} requested questions are available.`);

  const repeats = chosen.filter((c) => c.servedCount > 0).length;
  if (repeats) notes.push(`${repeats} question(s) repeat from earlier sittings (the never-seen ones ran out).`);

  // present in random order so topics are not clustered
  const shuffled = chosen.map((c) => ({ c, r: rnd() })).sort((a, b) => a.r - b.r).map((x) => x.c);
  return {
    qids: shuffled.map((c) => c.qid),
    requested: o.n,
    poolSize: subjectPool.length,
    notes,
    lockedExcluded: [...lockedExcluded].sort(),
    fromTopics: Math.min(primary.length, o.n),
    toppedUp,
    repeats,
  };
}
