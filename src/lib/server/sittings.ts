import { ObjectId, type Db } from "mongodb";
import { z } from "zod";
import type { AnswerKey } from "@/core/keyparse";
import { pickDrill, type Candidate } from "@/core/drillPicker";
import type { QType, Section } from "@/core/papers";
import type { Region } from "@/core/regions";
import { scoreSitting, type Response, type ScoredQuestion, type SittingResult } from "@/core/scoring";
import { FULL_PAPER_MS, MS_PER_MIN, phaseOf, type SittingPhase } from "@/core/timer";
import { getPaper } from "./papers";

export type SittingKind = "full" | "drill" | "sprint" | "weekly" | "subject" | "resolve" | "mixed";

export interface QSnap {
  qid: string;
  paperId: string;
  number: number;
  label?: string;
  section: Section;
  marks: number;
  type: QType;
  regions: Region[];
  key: AnswerKey | null;
  subject: string | null;
  topic: string | null;
}

export interface AnswerRec {
  response: Response;
  marked: boolean;
  visited: boolean;
  timeMs: number;
}

export interface SittingDoc {
  _id: ObjectId;
  kind: SittingKind;
  title: string;
  paperId?: string;
  planDayId?: number;
  status: "prepared" | "active" | "submitted";
  createdAt: Date;
  startedAt?: Date;
  deadlineAt?: Date;
  durationMs: number;
  /** Bumped on every accepted answer write. Submit only succeeds against the revision it scored. */
  rev: number;
  /** Highest client sequence applied; older (reordered or retried) writes are ignored. */
  lastSeq: number;
  qsnap: QSnap[];
  answers: Record<string, AnswerRec>;
  notes?: string[];
  result?: SittingResult;
  submittedAt?: Date;
  submitReason?: "manual" | "expired";
}

export class SittingError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly code = "bad-request",
  ) {
    super(message);
  }
}

const oid = (id: string): ObjectId => {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw new SittingError("Unknown sitting", 404, "not-found");
  return new ObjectId(id);
};

// ---------- input schemas ----------

export const AnswerWrite = z.object({
  seq: z.number().int().positive(),
  answers: z
    .record(
      z.string().regex(/^[\w-]{1,40}:\d{1,3}$/),
      z.object({
        response: z.union([z.string().max(24), z.array(z.string().regex(/^[A-D]$/)).max(4), z.null()]),
        marked: z.boolean(),
        visited: z.boolean(),
        timeMs: z.number().int().min(0).max(4 * 3600 * 1000),
      }),
    )
    .refine((a) => Object.keys(a).length >= 1 && Object.keys(a).length <= 70, "1 to 70 answers per write"),
});

export const PrepareIn = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("full"), paperId: z.string().max(40), linkedPaperIds: z.array(z.string()).max(60), minutes: z.number().int().min(1).max(300).optional(), planDayId: z.number().int().optional() }),
  z.object({
    mode: z.literal("drill"),
    kind: z.enum(["drill", "sprint", "weekly", "subject", "resolve", "mixed"]).default("drill"),
    n: z.number().int().min(1).max(65),
    minutes: z.number().int().min(1).max(300),
    subject: z.string().max(60).nullable().optional(),
    subjects: z.array(z.string().max(60)).max(12).optional(),
    topics: z.array(z.string().max(80)).max(30).optional(),
    includeLocked: z.boolean().optional(),
    includeOutOfSyllabus: z.boolean().optional(),
    linkedPaperIds: z.array(z.string()).max(60),
    today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    title: z.string().max(80).optional(),
    planDayId: z.number().int().optional(),
  }),
]);
export type PrepareInput = z.infer<typeof PrepareIn>;

// ---------- helpers ----------

const toScored = (q: QSnap): ScoredQuestion => ({ qid: q.qid, number: q.number, section: q.section, marks: q.marks, type: q.type, key: q.key });

const snapFromDoc = (d: Record<string, unknown>): QSnap => ({
  qid: String(d._id),
  paperId: String(d.paperId),
  number: Number(d.number),
  ...(d.label ? { label: String(d.label) } : {}),
  section: d.section as Section,
  marks: Number(d.marks),
  type: d.type as QType,
  regions: (d.regions as Region[]) ?? [],
  key: (d.key as AnswerKey | null) ?? null,
  subject: (d.subject as string | null) ?? null,
  topic: (d.topic as string | null) ?? null,
});

async function insertPrepared(db: Db, doc: Omit<SittingDoc, "_id">): Promise<SittingDoc> {
  const res = await db.collection<Omit<SittingDoc, "_id">>("sittings").insertOne(doc);
  return { _id: res.insertedId, ...doc };
}

/** How often and when each question appeared in a submitted sitting (drives "prefer unseen"). */
export async function servedStats(db: Db): Promise<Map<string, { count: number; last: number }>> {
  const rows = await db
    .collection("sittings")
    .aggregate<{ _id: string; n: number; last: Date }>([
      { $match: { status: "submitted" } },
      { $unwind: "$qsnap" },
      { $group: { _id: "$qsnap.qid", n: { $sum: 1 }, last: { $max: "$submittedAt" } } },
    ])
    .toArray();
  return new Map(rows.map((r) => [r._id, { count: r.n, last: r.last ? new Date(r.last).getTime() : 0 }]));
}

export async function loadCandidates(db: Db, linkedPaperIds: string[]): Promise<Candidate[]> {
  if (!linkedPaperIds.length) return [];
  const [docs, stats] = await Promise.all([
    db
      .collection("questions")
      .find({ paperId: { $in: linkedPaperIds }, "regions.0": { $exists: true }, key: { $ne: null } }, { projection: { paperId: 1, number: 1, subject: 1, topic: 1, inSyllabus2027: 1 } })
      .toArray(),
    servedStats(db),
  ]);
  return docs.map((d) => {
    const s = stats.get(String(d._id));
    return {
      qid: String(d._id),
      paperId: String(d.paperId),
      number: Number(d.number),
      subject: (d.subject as string | null) ?? null,
      topic: (d.topic as string | null) ?? null,
      inSyllabus2027: d.inSyllabus2027 !== false,
      servedCount: s?.count ?? 0,
      lastServedAt: s?.last ?? null,
    };
  });
}

// ---------- prepare ----------

/** Freeze the question list for a full paper. No clock starts here. */
export async function prepareFull(db: Db, input: Extract<PrepareInput, { mode: "full" }>, now = Date.now()): Promise<SittingDoc> {
  const paper = await getPaper(db, input.paperId);
  if (!paper) throw new SittingError("Unknown paper", 404, "not-found");
  if (!input.linkedPaperIds.includes(input.paperId)) throw new SittingError(`${paper.title} is not linked on this device. Link the PDF first.`, 400, "not-linked");
  const docs = await db.collection("questions").find({ paperId: input.paperId }).sort({ number: 1 }).toArray();
  const usable = docs.filter((d) => Array.isArray(d.regions) && d.regions.length > 0 && d.key);
  const expected = paper.kind === "official" ? 65 : docs.length;
  if (paper.kind === "official" && usable.length !== 65) {
    const have = new Set(usable.map((d) => d.number as number));
    const missing = Array.from({ length: 65 }, (_, i) => i + 1).filter((n) => !have.has(n));
    throw new SittingError(`${paper.title} is not ready: ${missing.length} question(s) are not both marked and keyed (${missing.slice(0, 12).join(", ")}${missing.length > 12 ? ", …" : ""}).`, 400, "not-ready");
  }
  if (!usable.length || usable.length !== expected) throw new SittingError("This source has no complete questions yet.", 400, "not-ready");
  return insertPrepared(db, {
    kind: "full",
    title: `Full paper ${paper.title.replace(/^GATE /, "")}`,
    paperId: input.paperId,
    ...(input.planDayId ? { planDayId: input.planDayId } : {}),
    status: "prepared",
    createdAt: new Date(now),
    durationMs: (input.minutes ?? 180) * MS_PER_MIN,
    rev: 0,
    lastSeq: 0,
    qsnap: usable.map(snapFromDoc),
    answers: {},
  });
}

/** Pick questions for a drill, sprint, test or re-solve and freeze them. */
export async function prepareDrill(db: Db, input: Extract<PrepareInput, { mode: "drill" }>, seed?: string | number, now = Date.now()): Promise<SittingDoc> {
  const candidates = await loadCandidates(db, input.linkedPaperIds);
  const pick = pickDrill(candidates, {
    n: input.n,
    subject: input.subject ?? null,
    subjects: input.subjects,
    topics: input.topics,
    includeLocked: input.includeLocked,
    includeOutOfSyllabus: input.includeOutOfSyllabus,
    today: input.today,
    linkedPaperIds: input.linkedPaperIds,
    seed,
  });
  if (!pick.qids.length) {
    const why = input.linkedPaperIds.length ? "No marked, keyed, in-syllabus questions match on the papers linked on this device." : "No papers are linked on this device.";
    throw new SittingError(`${why}${pick.notes.length ? " " + pick.notes.join(" ") : ""}`, 400, "empty-pool");
  }
  const docs = await db.collection("questions").find({ _id: { $in: pick.qids as never[] } }).toArray();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const qsnap = pick.qids.map((id) => byId.get(id)).filter(Boolean).map((d) => snapFromDoc(d!));
  const label = input.title ?? (input.subjects?.length ? input.subjects.join(" + ") : input.subject ? `${input.subject}${input.topics?.length ? `: ${input.topics.slice(0, 3).join(", ")}` : ""}` : "Mixed");
  return insertPrepared(db, {
    kind: input.kind,
    title: `${input.kind === "weekly" ? "Weekly test" : input.kind === "sprint" ? "Sprint" : input.kind === "subject" ? "Subject test" : input.kind === "resolve" ? "Re-solve" : "Drill"}: ${label}`,
    ...(input.planDayId ? { planDayId: input.planDayId } : {}),
    status: "prepared",
    createdAt: new Date(now),
    durationMs: input.minutes * MS_PER_MIN,
    rev: 0,
    lastSeq: 0,
    qsnap,
    answers: {},
    notes: pick.notes,
  });
}

/** Freeze a sitting made of specific questions (a re-solve). Order follows `qids`. */
export async function prepareFromQids(
  db: Db,
  qids: string[],
  opts: { title: string; minutes: number; kind?: SittingKind; notes?: string[]; planDayId?: number },
  now = Date.now(),
): Promise<SittingDoc> {
  const docs = await db.collection("questions").find({ _id: { $in: qids as never[] } }).toArray();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const qsnap = qids.map((id) => byId.get(id)).filter(Boolean).map((d) => snapFromDoc(d!));
  if (!qsnap.length) throw new SittingError("None of those questions exist any more.", 400, "empty-pool");
  return insertPrepared(db, {
    kind: opts.kind ?? "resolve",
    title: opts.title,
    ...(opts.planDayId ? { planDayId: opts.planDayId } : {}),
    status: "prepared",
    createdAt: new Date(now),
    durationMs: opts.minutes * MS_PER_MIN,
    rev: 0,
    lastSeq: 0,
    qsnap,
    answers: {},
    ...(opts.notes?.length ? { notes: opts.notes } : {}),
  });
}

// ---------- lifecycle ----------

/** Start the clock. Idempotent: starting an active or finished sitting returns it unchanged. */
export async function startSitting(db: Db, id: string, now = Date.now()): Promise<SittingDoc> {
  const _id = oid(id);
  const col = db.collection<SittingDoc>("sittings");
  const startedAt = new Date(now);
  await col.updateOne({ _id, status: "prepared" }, [{ $set: { status: "active", startedAt, deadlineAt: { $add: [startedAt, "$durationMs"] } } }]);
  const doc = await col.findOne({ _id });
  if (!doc) throw new SittingError("Unknown sitting", 404, "not-found");
  return doc;
}

export interface SaveResult {
  ok: true;
  stale: boolean;
  serverNow: number;
}

/**
 * Autosave. One atomic update, applied only while the sitting is active and before its deadline, and only if `seq`
 * is newer than the last applied write (so retries and reordered requests cannot overwrite newer answers).
 */
export async function saveAnswers(db: Db, id: string, body: z.infer<typeof AnswerWrite>, now = Date.now()): Promise<SaveResult> {
  const _id = oid(id);
  const col = db.collection<SittingDoc>("sittings");
  const qids = Object.keys(body.answers);
  const set: Record<string, unknown> = { lastSeq: body.seq, updatedAt: new Date(now) };
  for (const [qid, rec] of Object.entries(body.answers)) set[`answers.${qid}`] = rec;
  const res = await col.updateOne(
    { _id, status: "active", deadlineAt: { $gt: new Date(now) }, lastSeq: { $lt: body.seq }, "qsnap.qid": { $all: qids } },
    { $set: set, $inc: { rev: 1 } },
  );
  if (res.matchedCount === 1) return { ok: true, stale: false, serverNow: now };

  const doc = await col.findOne({ _id }, { projection: { status: 1, deadlineAt: 1, lastSeq: 1, "qsnap.qid": 1 } });
  if (!doc) throw new SittingError("Unknown sitting", 404, "not-found");
  if (doc.status === "submitted") throw new SittingError("This sitting is already submitted.", 409, "submitted");
  if (doc.status === "prepared") throw new SittingError("This sitting has not started.", 409, "not-started");
  if (doc.deadlineAt && now >= doc.deadlineAt.getTime()) {
    await submitSitting(db, id, now); // auto-submit on expiry
    throw new SittingError("Time is up. The sitting was submitted.", 409, "expired");
  }
  const known = new Set((doc.qsnap ?? []).map((q) => q.qid));
  if (qids.some((q) => !known.has(q))) throw new SittingError("Unknown question in this sitting.", 400, "unknown-question");
  if (doc.lastSeq >= body.seq) return { ok: true, stale: true, serverNow: now };
  throw new SittingError("Save conflicted; retry.", 409, "conflict");
}

/**
 * Score and close a sitting with a single conditional update. Idempotent: submitting twice returns the stored result.
 * If an autosave lands between reading and writing, the revision check fails and the score is recomputed.
 * An expired sitting is submitted with reason "expired" and submittedAt = its deadline.
 */
export async function submitSitting(db: Db, id: string, now = Date.now()): Promise<SittingDoc> {
  const _id = oid(id);
  const col = db.collection<SittingDoc>("sittings");
  for (let attempt = 0; attempt < 8; attempt++) {
    const doc = await col.findOne({ _id });
    if (!doc) throw new SittingError("Unknown sitting", 404, "not-found");
    if (doc.status === "submitted") return doc;
    if (doc.status === "prepared" || !doc.deadlineAt) throw new SittingError("This sitting has not started.", 409, "not-started");
    const expired = now >= doc.deadlineAt.getTime();
    const result = scoreSitting(doc.qsnap.map(toScored), doc.answers ?? {});
    const res = await col.updateOne(
      { _id, status: "active", rev: doc.rev },
      { $set: { status: "submitted", result, submittedAt: expired ? doc.deadlineAt : new Date(now), submitReason: expired ? "expired" : "manual" } },
    );
    if (res.matchedCount === 1) {
      const final = (await col.findOne({ _id }))!;
      if (final.kind === "resolve" && final.result) await autoResolveErrors(db, final);
      return final;
    }
  }
  throw new SittingError("Could not submit; try again.", 409, "conflict");
}

/** A re-solve sitting closes the error-log entries for the questions it got right. Best effort: never blocks a submit. */
async function autoResolveErrors(db: Db, doc: SittingDoc): Promise<void> {
  try {
    const right = doc.result!.perQuestion.filter(([, st]) => st === "correct" || st === "bonus").map(([qid]) => qid);
    if (right.length) await db.collection("errorLog").updateMany({ questionId: { $in: right }, resolvedAt: { $exists: false } }, { $set: { resolvedAt: doc.submittedAt ?? new Date() } });
  } catch {
    /* ignore */
  }
}

/** Submit every active sitting whose deadline has passed (called when opening Today or the dashboard). */
export async function finalizeExpired(db: Db, now = Date.now()): Promise<number> {
  const due = await db.collection<SittingDoc>("sittings").find({ status: "active", deadlineAt: { $lte: new Date(now) } }, { projection: { _id: 1 } }).toArray();
  let n = 0;
  for (const d of due) {
    try {
      await submitSitting(db, d._id.toHexString(), now);
      n++;
    } catch {
      /* another request finalized it */
    }
  }
  return n;
}

export async function discardPrepared(db: Db, id: string): Promise<boolean> {
  return (await db.collection("sittings").deleteOne({ _id: oid(id), status: "prepared" })).deletedCount === 1;
}

// ---------- views ----------

export interface SittingView {
  _id: string;
  kind: SittingKind;
  title: string;
  paperId?: string;
  planDayId?: number;
  status: SittingDoc["status"];
  phase: SittingPhase;
  durationMs: number;
  startedAt: number | null;
  deadlineAt: number | null;
  serverNow: number;
  qsnap: (Omit<QSnap, "key"> & { key?: AnswerKey | null })[];
  answers: Record<string, AnswerRec>;
  notes?: string[];
  result?: SittingResult;
  submitReason?: "manual" | "expired";
  submittedAt?: number | null;
}

/** What the browser sees. Answer keys stay on the server until the sitting is submitted. */
export function toView(doc: SittingDoc, now: number): SittingView {
  const done = doc.status === "submitted";
  return {
    _id: doc._id.toHexString(),
    kind: doc.kind,
    title: doc.title,
    ...(doc.paperId ? { paperId: doc.paperId } : {}),
    ...(doc.planDayId ? { planDayId: doc.planDayId } : {}),
    status: doc.status,
    phase: phaseOf({ status: doc.status, deadlineAt: doc.deadlineAt?.getTime() ?? null }, now),
    durationMs: doc.durationMs,
    startedAt: doc.startedAt?.getTime() ?? null,
    deadlineAt: doc.deadlineAt?.getTime() ?? null,
    serverNow: now,
    qsnap: doc.qsnap.map((q) => (done ? q : { ...q, key: undefined })),
    answers: doc.answers ?? {},
    ...(doc.notes ? { notes: doc.notes } : {}),
    ...(doc.result ? { result: doc.result } : {}),
    ...(doc.submitReason ? { submitReason: doc.submitReason } : {}),
    ...(doc.submittedAt ? { submittedAt: doc.submittedAt.getTime() } : {}),
  };
}

/** Load a sitting, auto-submitting it first if its deadline has passed (works when reopening after the deadline). */
export async function getSitting(db: Db, id: string, now = Date.now()): Promise<SittingDoc> {
  const _id = oid(id);
  let doc = await db.collection<SittingDoc>("sittings").findOne({ _id });
  if (!doc) throw new SittingError("Unknown sitting", 404, "not-found");
  if (doc.status === "active" && doc.deadlineAt && now >= doc.deadlineAt.getTime()) doc = await submitSitting(db, id, now);
  return doc;
}

export interface SittingSummary {
  _id: string;
  kind: SittingKind;
  title: string;
  status: SittingDoc["status"];
  createdAt: number;
  startedAt: number | null;
  deadlineAt: number | null;
  durationMs: number;
  questions: number;
  score: number | null;
  max: number | null;
  planDayId?: number;
}

export async function listSittings(db: Db, opts: { status?: SittingDoc["status"]; limit?: number } = {}, now = Date.now()): Promise<SittingSummary[]> {
  await finalizeExpired(db, now);
  const rows = await db
    .collection<SittingDoc>("sittings")
    .find(opts.status ? { status: opts.status } : {}, { projection: { qsnap: { $slice: 0 }, answers: 0 } })
    .sort({ createdAt: -1 })
    .limit(opts.limit ?? 30)
    .toArray();
  const counts = await db
    .collection<SittingDoc>("sittings")
    .aggregate<{ _id: ObjectId; n: number }>([{ $match: { _id: { $in: rows.map((r) => r._id) } } }, { $project: { n: { $size: "$qsnap" } } }])
    .toArray();
  const nById = new Map(counts.map((c) => [c._id.toHexString(), c.n]));
  return rows.map((r) => ({
    _id: r._id.toHexString(),
    kind: r.kind,
    title: r.title,
    status: r.status,
    createdAt: r.createdAt.getTime(),
    startedAt: r.startedAt?.getTime() ?? null,
    deadlineAt: r.deadlineAt?.getTime() ?? null,
    durationMs: r.durationMs,
    questions: nById.get(r._id.toHexString()) ?? 0,
    score: r.result?.score ?? null,
    max: r.result?.max ?? null,
    ...(r.planDayId ? { planDayId: r.planDayId } : {}),
  }));
}

export { FULL_PAPER_MS };
