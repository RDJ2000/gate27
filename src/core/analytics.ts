import type { QStatus } from "./scoring";

/** Why a question was lost. Stored on error-log entries. */
export const CAUSES = [
  { id: "concept", label: "Concept gap" },
  { id: "calc", label: "Calculation slip" },
  { id: "misread", label: "Misread the question" },
  { id: "time", label: "Ran out of time" },
  { id: "guess", label: "Guessed" },
] as const;
export type CauseId = (typeof CAUSES)[number]["id"];
export const causeLabel = (id: string) => CAUSES.find((c) => c.id === id)?.label ?? id;
export const isCause = (s: string): s is CauseId => CAUSES.some((c) => c.id === s);

export const SLOW_MS = 4 * 60_000; // "questions over 4 minutes"

/** The bits of a submitted sitting that analytics needs. */
export interface SittingLite {
  id: string;
  kind: string;
  title: string;
  paperId?: string;
  submittedAt: number;
  score: number;
  max: number;
  ga: { score: number; max: number };
  cs: { score: number; max: number };
  /** [qid, status, awarded, timeMs] */
  perQuestion: [string, QStatus, number, number][];
  questions: { qid: string; subject: string | null; topic: string | null; marks: number }[];
}

export interface TrendPoint {
  id: string;
  title: string;
  paperId?: string;
  at: number;
  score: number;
  max: number;
  ga: number;
  cs: number;
}

/** Full-paper results in time order, for the trend against the 70 target. */
export function scoreTrend(sittings: SittingLite[]): TrendPoint[] {
  return sittings
    .filter((s) => s.kind === "full")
    .sort((a, b) => a.submittedAt - b.submittedAt)
    .map((s) => ({ id: s.id, title: s.title, paperId: s.paperId, at: s.submittedAt, score: s.score, max: s.max, ga: s.ga.score, cs: s.cs.score }));
}

export interface SubjectLoss {
  subject: string;
  /** Marks lost: for each wrong or skipped question, its marks plus any negative penalty. */
  lost: number;
  offered: number;
  negative: number;
  wrong: number;
  skipped: number;
}

/** Marks lost by subject across the given sittings. Marks-to-all and unkeyed questions are ignored. */
export function lostBySubject(sittings: SittingLite[]): SubjectLoss[] {
  const m = new Map<string, SubjectLoss>();
  for (const s of sittings) {
    const q = new Map(s.questions.map((x) => [x.qid, x]));
    for (const [qid, status, awarded] of s.perQuestion) {
      const info = q.get(qid);
      if (!info?.subject || status === "unkeyed" || status === "bonus") continue;
      const e = m.get(info.subject) ?? { subject: info.subject, lost: 0, offered: 0, negative: 0, wrong: 0, skipped: 0 };
      e.offered += info.marks;
      if (status !== "correct") {
        e.lost += info.marks - awarded;
        if (awarded < 0) e.negative += -awarded;
        if (status === "wrong") e.wrong++;
        else if (status === "skipped") e.skipped++;
      }
      m.set(info.subject, e);
    }
  }
  return [...m.values()].map((e) => ({ ...e, lost: round(e.lost), negative: round(e.negative) })).sort((a, b) => b.lost - a.lost);
}

export interface TopicStat {
  subject: string;
  topic: string;
  attempted: number;
  correct: number;
  /** 0..1 */
  accuracy: number;
}

/** Accuracy by topic: correct / attempted (answered), over topics with at least `min` attempts. Worst first. */
export function topicAccuracy(sittings: SittingLite[], min = 1): TopicStat[] {
  const m = new Map<string, TopicStat>();
  for (const s of sittings) {
    const q = new Map(s.questions.map((x) => [x.qid, x]));
    for (const [qid, status] of s.perQuestion) {
      const info = q.get(qid);
      if (!info?.subject || !info.topic || (status !== "correct" && status !== "wrong")) continue;
      const k = `${info.subject}|${info.topic}`;
      const e = m.get(k) ?? { subject: info.subject, topic: info.topic, attempted: 0, correct: 0, accuracy: 0 };
      e.attempted++;
      if (status === "correct") e.correct++;
      m.set(k, e);
    }
  }
  return [...m.values()]
    .filter((e) => e.attempted >= min)
    .map((e) => ({ ...e, accuracy: e.correct / e.attempted }))
    .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted);
}

export interface SittingReview {
  attempted: number;
  skipped: number;
  /** Time on questions that were answered, and on all of them. */
  totalMs: number;
  avgAttemptedMs: number;
  slow: { qid: string; ms: number }[];
  longest: { qid: string; ms: number } | null;
}

/** Per-sitting facts for the review header: unattempted, time per question, questions over 4 minutes. */
export function reviewStats(perQuestion: [string, QStatus, number, number][]): SittingReview {
  const attemptedRows = perQuestion.filter(([, st]) => st === "correct" || st === "wrong");
  const totalMs = perQuestion.reduce((s, [, , , t]) => s + t, 0);
  const slow = perQuestion.filter(([, , , t]) => t > SLOW_MS).map(([qid, , , t]) => ({ qid, ms: t })).sort((a, b) => b.ms - a.ms);
  const longest = perQuestion.reduce<{ qid: string; ms: number } | null>((a, [qid, , , t]) => (t > 0 && (!a || t > a.ms) ? { qid, ms: t } : a), null);
  return {
    attempted: attemptedRows.length,
    skipped: perQuestion.filter(([, st]) => st === "skipped").length,
    totalMs,
    avgAttemptedMs: attemptedRows.length ? Math.round(attemptedRows.reduce((s, [, , , t]) => s + t, 0) / attemptedRows.length) : 0,
    slow,
    longest,
  };
}

export function causeBreakdown(entries: { cause: string }[]): { cause: string; count: number }[] {
  const m = new Map<string, number>();
  for (const e of entries) m.set(e.cause, (m.get(e.cause) ?? 0) + 1);
  return CAUSES.map((c) => ({ cause: c.id as string, count: m.get(c.id) ?? 0 }));
}

const round = (v: number) => Math.round(v * 100) / 100;

export const TARGET_SCORE = 70;
export const EXAM_DATE = "2027-02-06";

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}
