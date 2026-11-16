import { ObjectId, type Db } from "mongodb";
import { z } from "zod";
import { CAUSES, type CauseId } from "@/core/analytics";
import { prepareFromQids, SittingError, type SittingDoc } from "./sittings";

export const ErrorIn = z.object({
  sittingId: z.string().regex(/^[0-9a-f]{24}$/i),
  qid: z.string().regex(/^[\w-]{1,40}:\d{1,3}$/),
  cause: z.enum(CAUSES.map((c) => c.id) as [CauseId, ...CauseId[]]),
  fix: z.string().trim().max(240),
});
export type ErrorInput = z.infer<typeof ErrorIn>;

export interface ErrorDoc {
  _id: string; // `${sittingId}:${qid}`
  questionId: string;
  sittingId: string;
  paperId: string;
  number: number;
  subject: string | null;
  topic: string | null;
  cause: CauseId;
  fix: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
}

/**
 * Log why a question was lost. Only questions the sitting scored wrong or skipped can be logged. One entry per
 * question per sitting; saving again edits it. Subject and topic come from the question, not from the client.
 */
export async function saveError(db: Db, input: ErrorInput, now = Date.now()): Promise<ErrorDoc> {
  const sitting = await db.collection<SittingDoc>("sittings").findOne({ _id: new ObjectId(input.sittingId) });
  if (!sitting) throw new SittingError("Unknown sitting", 404, "not-found");
  if (sitting.status !== "submitted" || !sitting.result) throw new SittingError("Log errors after the sitting is submitted.", 409, "not-submitted");
  const row = sitting.result.perQuestion.find(([qid]) => qid === input.qid);
  if (!row) throw new SittingError("That question is not in this sitting.", 400, "unknown-question");
  if (row[1] !== "wrong" && row[1] !== "skipped") throw new SittingError("Only wrong or skipped questions go in the error log.", 400, "not-an-error");
  const q = sitting.qsnap.find((x) => x.qid === input.qid)!;
  const _id = `${input.sittingId}:${input.qid}`;
  const at = new Date(now);
  await db.collection<ErrorDoc>("errorLog").updateOne(
    { _id },
    {
      $set: { questionId: input.qid, sittingId: input.sittingId, paperId: q.paperId, number: q.number, subject: q.subject, topic: q.topic, cause: input.cause, fix: input.fix, updatedAt: at },
      $setOnInsert: { createdAt: at },
    },
    { upsert: true },
  );
  return (await db.collection<ErrorDoc>("errorLog").findOne({ _id }))!;
}

export interface ErrorFilter {
  sittingId?: string;
  status?: "open" | "resolved" | "all";
  subject?: string;
  cause?: string;
  limit?: number;
}

export async function listErrors(db: Db, f: ErrorFilter = {}): Promise<ErrorDoc[]> {
  const q: Record<string, unknown> = {};
  if (f.sittingId) q.sittingId = f.sittingId;
  if (f.status === "open") q.resolvedAt = { $exists: false };
  if (f.status === "resolved") q.resolvedAt = { $exists: true };
  if (f.subject) q.subject = f.subject;
  if (f.cause) q.cause = f.cause;
  return db.collection<ErrorDoc>("errorLog").find(q as never).sort({ createdAt: -1 }).limit(f.limit ?? 500).toArray();
}

export async function setResolved(db: Db, id: string, resolved: boolean, now = Date.now()): Promise<boolean> {
  const res = await db.collection<ErrorDoc>("errorLog").updateOne({ _id: id }, resolved ? { $set: { resolvedAt: new Date(now) } } : { $unset: { resolvedAt: "" } });
  return res.matchedCount === 1;
}

/**
 * The weekly re-solve list: open errors from the last `days` days, newest first, one per question.
 * Falls back to older open errors when the last week has fewer than `min`.
 */
export async function weeklyResolveList(db: Db, opts: { days?: number; min?: number } = {}, now = Date.now()): Promise<ErrorDoc[]> {
  const since = new Date(now - (opts.days ?? 7) * 86_400_000);
  const open = await db.collection<ErrorDoc>("errorLog").find({ resolvedAt: { $exists: false } }).sort({ createdAt: -1 }).toArray();
  const seen = new Set<string>();
  const unique = open.filter((e) => (seen.has(e.questionId) ? false : (seen.add(e.questionId), true)));
  const recent = unique.filter((e) => e.createdAt >= since);
  return recent.length >= (opts.min ?? 1) ? recent : unique;
}

/** Build and freeze the weekly re-solve drill from the error log. Only papers linked on this device are used. */
export async function prepareWeeklyResolve(
  db: Db,
  opts: { linkedPaperIds: string[]; n?: number; minutes?: number; days?: number },
  now = Date.now(),
): Promise<SittingDoc> {
  const list = await weeklyResolveList(db, { days: opts.days }, now);
  const linked = new Set(opts.linkedPaperIds);
  const usable = list.filter((e) => linked.has(e.paperId));
  const skipped = list.length - usable.length;
  if (!list.length) throw new SittingError("The error log has nothing open to re-solve.", 400, "empty-pool");
  if (!usable.length) throw new SittingError(`All ${list.length} open mistakes are on papers that are not linked on this device.`, 400, "not-linked");
  const n = opts.n ?? 15;
  const picked = usable.slice(0, n);
  const notes = [`${picked.length} question(s) from your error log (newest first).`];
  if (skipped) notes.push(`${skipped} open mistake(s) left out because their paper is not linked on this device.`);
  return prepareFromQids(db, picked.map((e) => e.questionId), { title: "Weekly re-solve", minutes: opts.minutes ?? Math.max(10, Math.round(picked.length * 2.75)), kind: "resolve", notes }, now);
}

/** Counts of wrong/skipped questions in a sitting that are not in the error log yet. */
export async function unloggedCount(db: Db, sittingId: string): Promise<number> {
  const s = await db.collection<SittingDoc>("sittings").findOne({ _id: new ObjectId(sittingId) }, { projection: { "result.perQuestion": 1 } });
  if (!s?.result) return 0;
  const errs = new Set((await db.collection<ErrorDoc>("errorLog").find({ sittingId }, { projection: { questionId: 1 } }).toArray()).map((e) => e.questionId));
  return s.result.perQuestion.filter(([qid, st]) => (st === "wrong" || st === "skipped") && !errs.has(qid)).length;
}
