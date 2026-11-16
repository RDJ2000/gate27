import type { Db } from "mongodb";
import { EXAM_DATE, TARGET_SCORE, causeBreakdown, daysBetween, lostBySubject, scoreTrend, topicAccuracy, type SittingLite } from "@/core/analytics";
import { loadSlots, weakestSubjects } from "./plan";
import type { SittingDoc } from "./sittings";

export interface Dashboard {
  today: string;
  target: number;
  trend: ReturnType<typeof scoreTrend>;
  lostAll: ReturnType<typeof lostBySubject>;
  lostFull: ReturnType<typeof lostBySubject>;
  topics: ReturnType<typeof topicAccuracy>;
  causes: ReturnType<typeof causeBreakdown>;
  openErrors: number;
  resolvedErrors: number;
  weakest: string[];
  plan: { total: number; done: number; skipped: number; moved: number; daysLeftWithWork: number; calendarDaysToExam: number; examDate: string };
  totals: { sittings: number; answered: number };
}

export async function loadSittingsLite(db: Db): Promise<SittingLite[]> {
  const docs = await db
    .collection<SittingDoc>("sittings")
    .find({ status: "submitted", result: { $exists: true } }, { projection: { kind: 1, title: 1, paperId: 1, submittedAt: 1, result: 1, "qsnap.qid": 1, "qsnap.subject": 1, "qsnap.topic": 1, "qsnap.marks": 1 } })
    .sort({ submittedAt: 1 })
    .toArray();
  return docs.map((d) => ({
    id: d._id.toHexString(),
    kind: d.kind,
    title: d.title,
    paperId: d.paperId,
    submittedAt: d.submittedAt?.getTime() ?? 0,
    score: d.result!.score,
    max: d.result!.max,
    ga: { score: d.result!.ga.score, max: d.result!.ga.max },
    cs: { score: d.result!.cs.score, max: d.result!.cs.max },
    perQuestion: d.result!.perQuestion,
    questions: d.qsnap.map((q) => ({ qid: q.qid, subject: q.subject, topic: q.topic, marks: q.marks })),
  }));
}

export async function dashboardData(db: Db, today: string): Promise<Dashboard> {
  const [sittings, errors, slots, weakest] = await Promise.all([
    loadSittingsLite(db),
    db.collection("errorLog").find({}, { projection: { cause: 1, resolvedAt: 1 } }).toArray(),
    loadSlots(db),
    weakestSubjects(db, 2),
  ]);
  const full = sittings.filter((s) => s.kind === "full");
  return {
    today,
    target: TARGET_SCORE,
    trend: scoreTrend(sittings),
    lostAll: lostBySubject(sittings),
    lostFull: lostBySubject(full),
    topics: topicAccuracy(sittings, 1),
    causes: causeBreakdown(errors as unknown as { cause: string }[]),
    openErrors: errors.filter((e) => !e.resolvedAt).length,
    resolvedErrors: errors.filter((e) => e.resolvedAt).length,
    weakest,
    plan: {
      total: slots.length,
      done: slots.filter((s) => s.status === "done").length,
      skipped: slots.filter((s) => s.status === "skipped").length,
      moved: slots.filter((s) => s.content && s.content.origDate < s.date).length,
      daysLeftWithWork: slots.filter((s) => s.content && s.date >= today && s.status !== "done" && s.status !== "skipped").length,
      calendarDaysToExam: Math.max(0, daysBetween(today, EXAM_DATE)),
      examDate: EXAM_DATE,
    },
    totals: { sittings: sittings.length, answered: sittings.reduce((n, s) => n + s.perQuestion.filter(([, st]) => st === "correct" || st === "wrong").length, 0) },
  };
}
