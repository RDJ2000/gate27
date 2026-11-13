import type { AnswerKey } from "./keyparse";
import type { QType, Section } from "./papers";

/** What a student can answer: MCQ "A", MSQ ["A","C"], NAT "3.5" (typed text). null/empty = not attempted. */
export type Response = string | string[] | number | null | undefined;

export interface ScoredQuestion {
  qid: string;
  number: number;
  section: Section;
  marks: number;
  type: QType;
  key: AnswerKey | null;
}

export type QStatus = "correct" | "wrong" | "skipped" | "bonus" | "unkeyed";

export interface QResult {
  qid: string;
  status: QStatus;
  /** Marks gained (positive), lost (negative) or 0. */
  awarded: number;
}

const EPS = 1e-9;

export function isAttempted(type: QType, response: Response): boolean {
  if (response === null || response === undefined) return false;
  if (Array.isArray(response)) return response.length > 0;
  if (typeof response === "number") return Number.isFinite(response);
  return response.trim() !== "";
}

const sortedLetters = (r: Response): string[] =>
  (Array.isArray(r) ? r : typeof r === "string" ? [r] : []).map((x) => String(x).trim().toUpperCase()).filter(Boolean).sort();

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Strict numeric parse for NAT answers (what the on-screen keypad can produce). */
export function parseNat(r: Response): number | null {
  if (typeof r === "number") return Number.isFinite(r) ? r : null;
  if (typeof r !== "string") return null;
  const t = r.trim();
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/**
 * Score one question.
 * MCQ: wrong costs marks/3 (1/3 for a 1-mark, 2/3 for a 2-mark question). MSQ: all-or-nothing, no negative.
 * NAT: correct inside the key's range(s), no negative. `mta` (marks to all) awards full marks even if skipped.
 */
export function scoreQuestion(q: ScoredQuestion, response: Response): QResult {
  const none = { qid: q.qid, awarded: 0 };
  if (!q.key) return { ...none, status: "unkeyed" };
  if (q.key.kind === "mta") return { qid: q.qid, status: "bonus", awarded: q.marks };
  if (!isAttempted(q.type, response)) return { ...none, status: "skipped" };

  const key = q.key;
  if (key.kind === "mcq") {
    const given = sortedLetters(response);
    const ok = given.length === 1 && (given[0] === key.answer || (key.alt ?? []).includes(given[0]));
    return ok ? { qid: q.qid, status: "correct", awarded: q.marks } : { qid: q.qid, status: "wrong", awarded: -q.marks / 3 };
  }
  if (key.kind === "msq") {
    const given = sortedLetters(response);
    const ok = sameSet(given, [...key.answers].sort()) || (key.alt ?? []).some((a) => sameSet(given, [...a].sort()));
    return ok ? { qid: q.qid, status: "correct", awarded: q.marks } : { ...none, status: "wrong" };
  }
  // nat
  const v = parseNat(response);
  const inRange = (r: { min: number; max: number }) => v !== null && v >= r.min - EPS && v <= r.max + EPS;
  const ok = inRange(key) || (key.alt ?? []).some(inRange);
  return ok ? { qid: q.qid, status: "correct", awarded: q.marks } : { ...none, status: "wrong" };
}

export interface SectionTotals {
  score: number;
  max: number;
  correct: number;
  wrong: number;
  skipped: number;
}

export interface SittingResult {
  score: number;
  max: number;
  /** Marks lost to negative marking, as a positive number. */
  negative: number;
  correct: number;
  wrong: number;
  skipped: number;
  unkeyed: number;
  ga: SectionTotals;
  cs: SectionTotals;
  /** [qid, status, awarded, timeMs] per question, in paper order. */
  perQuestion: [string, QStatus, number, number][];
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;
const empty = (): SectionTotals => ({ score: 0, max: 0, correct: 0, wrong: 0, skipped: 0 });

export function scoreSitting(questions: ScoredQuestion[], answers: Record<string, { response?: Response; timeMs?: number } | undefined>): SittingResult {
  const ga = empty();
  const cs = empty();
  let negative = 0;
  let unkeyed = 0;
  const perQuestion: SittingResult["perQuestion"] = [];
  for (const q of questions) {
    const a = answers[q.qid];
    const r = scoreQuestion(q, a?.response);
    const sec = q.section === "GA" ? ga : cs;
    sec.max += q.marks;
    sec.score += r.awarded;
    if (r.status === "correct" || r.status === "bonus") sec.correct++;
    else if (r.status === "wrong") sec.wrong++;
    else if (r.status === "skipped") sec.skipped++;
    else unkeyed++;
    if (r.awarded < 0) negative += -r.awarded;
    perQuestion.push([q.qid, r.status, round(r.awarded), Math.max(0, Math.round(a?.timeMs ?? 0))]);
  }
  for (const s of [ga, cs]) s.score = round(s.score);
  return {
    score: round(ga.score + cs.score),
    max: ga.max + cs.max,
    negative: round(negative),
    correct: ga.correct + cs.correct,
    wrong: ga.wrong + cs.wrong,
    skipped: ga.skipped + cs.skipped,
    unkeyed,
    ga,
    cs,
    perQuestion,
  };
}
