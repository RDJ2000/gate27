import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, type Db } from "mongodb";
import { ensureIndexes } from "@/lib/indexes";
import { applyKeys } from "@/lib/server/keys";
import { putQuestions } from "@/lib/server/questions";
import { defaultsFor } from "@/core/papers";
import {
  AnswerWrite,
  SittingError,
  finalizeExpired,
  getSitting,
  prepareDrill,
  prepareFull,
  saveAnswers,
  startSitting,
  submitSitting,
  toView,
  listSittings,
  discardPrepared,
  type SittingDoc,
} from "@/lib/server/sittings";

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const region = { page: 1, x: 0.05, y: 0.1, w: 0.9, h: 0.2 };
const T0 = Date.UTC(2027, 0, 1, 10, 0, 0);
const MIN = 60_000;

/** Build a complete, marked, keyed paper: every answer is "A" except NAT Q40 (2 to 2.2). */
async function seedPaper(paperId: string, opts: { skipKeyFor?: number[]; topic?: [string, string] } = {}) {
  const items = Array.from({ length: 65 }, (_, i) => {
    const n = i + 1;
    const d = defaultsFor(paperId === "2019" ? "ga-cs" : "q65", n);
    return { number: n, q: { section: d.section, marks: d.marks, type: (n === 40 ? "NAT" : "MCQ") as "NAT" | "MCQ", regions: [region], subject: opts.topic?.[0] ?? (d.section === "GA" ? "Aptitude" : "Networks"), topic: opts.topic?.[1] ?? (d.section === "GA" ? null : "TCP") } };
  });
  await putQuestions(db, paperId, items);
  await applyKeys(
    db,
    paperId,
    items.filter((i) => !opts.skipKeyFor?.includes(i.number)).map((i) => ({ number: i.number, key: i.number === 40 ? { kind: "nat" as const, min: 2, max: 2.2 } : { kind: "mcq" as const, answer: "A" } })),
  );
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await new MongoClient(mongod.getUri()).connect();
  db = client.db("sit");
  await ensureIndexes(db);
  await seedPaper("2019");
  await seedPaper("2022");
});
afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

const full = (paperId = "2019", extra: Record<string, unknown> = {}) => ({ mode: "full" as const, paperId, linkedPaperIds: [paperId], ...extra });
const ans = (qid: string, response: string | string[] | null, extra = {}) => ({ [qid]: { response, marked: false, visited: true, timeMs: 5000, ...extra } });

describe("prepare", () => {
  it("freezes the questions without starting a clock", async () => {
    const d = await prepareFull(db, full(), T0);
    expect(d).toMatchObject({ kind: "full", status: "prepared", durationMs: 180 * MIN, rev: 0 });
    expect(d.qsnap).toHaveLength(65);
    expect(d.startedAt).toBeUndefined();
    expect(d.deadlineAt).toBeUndefined();
    expect(toView(d, T0).phase).toBe("prepared");
  });
  it("refuses a paper that is not linked on this device", async () => {
    await expect(prepareFull(db, { mode: "full", paperId: "2019", linkedPaperIds: [] }, T0)).rejects.toMatchObject({ code: "not-linked" });
  });
  it("refuses a paper with unkeyed questions and says which", async () => {
    await seedPaper("2018", { skipKeyFor: [3, 40] });
    await expect(prepareFull(db, full("2018"), T0)).rejects.toThrow(/2 question\(s\).*3, 40/);
  });
  it("never sends answer keys to the browser until the sitting is submitted", async () => {
    const d = await prepareFull(db, full(), T0);
    expect(JSON.stringify(toView(d, T0))).not.toContain('"answer":"A"');
    expect(toView(d, T0).qsnap.every((q) => q.key === undefined)).toBe(true);
    const s = await startSitting(db, d._id.toHexString(), T0);
    const sub = await submitSitting(db, s._id.toHexString(), T0 + MIN);
    expect(toView(sub, T0 + MIN).qsnap[0].key).toEqual({ kind: "mcq", answer: "A" });
  });
  it("can discard a prepared sitting but not a started one", async () => {
    const d = await prepareFull(db, full(), T0);
    expect(await discardPrepared(db, d._id.toHexString())).toBe(true);
    const e = await prepareFull(db, full(), T0);
    await startSitting(db, e._id.toHexString(), T0);
    expect(await discardPrepared(db, e._id.toHexString())).toBe(false);
  });
});

describe("start and the server-side clock", () => {
  it("stores startedAt and deadlineAt = startedAt + durationMs on the server", async () => {
    const d = await prepareFull(db, full("2019", { minutes: 90 }), T0);
    const s = await startSitting(db, d._id.toHexString(), T0 + 5 * MIN);
    expect(s.status).toBe("active");
    expect(s.startedAt!.getTime()).toBe(T0 + 5 * MIN);
    expect(s.deadlineAt!.getTime()).toBe(T0 + 95 * MIN);
    expect(toView(s, T0 + 6 * MIN)).toMatchObject({ phase: "running", deadlineAt: T0 + 95 * MIN, serverNow: T0 + 6 * MIN });
  });
  it("start is idempotent: a second start (refresh, double click) does not move the deadline", async () => {
    const d = await prepareFull(db, full(), T0);
    const a = await startSitting(db, d._id.toHexString(), T0);
    const b = await startSitting(db, d._id.toHexString(), T0 + 30 * MIN);
    expect(b.startedAt!.getTime()).toBe(a.startedAt!.getTime());
    expect(b.deadlineAt!.getTime()).toBe(a.deadlineAt!.getTime());
  });
  it("reopening later gives the same deadline (no pause)", async () => {
    const d = await prepareFull(db, full(), T0);
    await startSitting(db, d._id.toHexString(), T0);
    const v1 = toView(await getSitting(db, d._id.toHexString(), T0 + 10 * MIN), T0 + 10 * MIN);
    const v2 = toView(await getSitting(db, d._id.toHexString(), T0 + 100 * MIN), T0 + 100 * MIN);
    expect(v1.deadlineAt).toBe(v2.deadlineAt);
    expect(v2.deadlineAt! - v2.serverNow).toBe(80 * MIN);
  });
});

describe("autosave", () => {
  it("saves answers atomically and only while the sitting is running", async () => {
    const d = await prepareFull(db, full(), T0);
    const id = d._id.toHexString();
    await expect(saveAnswers(db, id, { seq: 1, answers: ans("2019:1", "A") }, T0)).rejects.toMatchObject({ code: "not-started", status: 409 });
    await startSitting(db, id, T0);
    const r = await saveAnswers(db, id, { seq: 2, answers: { ...ans("2019:1", "A"), ...ans("2019:12", "B", { marked: true }), ...ans("2019:40", "2.1") } }, T0 + MIN);
    expect(r).toMatchObject({ ok: true, stale: false });
    const doc = (await getSitting(db, id, T0 + MIN))!;
    expect(doc.answers["2019:12"]).toEqual({ response: "B", marked: true, visited: true, timeMs: 5000 });
    expect(doc.rev).toBe(1);
  });
  it("ignores reordered or retried writes with an older sequence", async () => {
    const d = await prepareFull(db, full(), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await saveAnswers(db, id, { seq: 10, answers: ans("2019:1", "C") }, T0 + MIN);
    const stale = await saveAnswers(db, id, { seq: 9, answers: ans("2019:1", "A") }, T0 + MIN);
    expect(stale).toMatchObject({ ok: true, stale: true });
    const same = await saveAnswers(db, id, { seq: 10, answers: ans("2019:1", "A") }, T0 + MIN);
    expect(same.stale).toBe(true);
    expect((await getSitting(db, id, T0 + MIN)).answers["2019:1"].response).toBe("C");
  });
  it("rejects questions that are not in the sitting, without writing them", async () => {
    const d = await prepareFull(db, full(), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await expect(saveAnswers(db, id, { seq: 1, answers: ans("2022:1", "A") }, T0 + MIN)).rejects.toMatchObject({ code: "unknown-question" });
    expect(Object.keys((await getSitting(db, id, T0 + MIN)).answers)).toEqual([]);
  });
  it("validates the request shape", () => {
    expect(AnswerWrite.safeParse({ seq: 1, answers: ans("2019:1", "A") }).success).toBe(true);
    expect(AnswerWrite.safeParse({ seq: 1, answers: ans("2019:1", ["A", "C"]) }).success).toBe(true);
    expect(AnswerWrite.safeParse({ seq: 1, answers: ans("2019:1", ["Z"]) }).success).toBe(false);
    expect(AnswerWrite.safeParse({ seq: 1, answers: {} }).success).toBe(false);
    expect(AnswerWrite.safeParse({ seq: 1, answers: ans("a.b:1", "A") }).success).toBe(false);
    expect(AnswerWrite.safeParse({ seq: 1, answers: { "2019:1": { response: "A", marked: false, visited: true, timeMs: -1 } } }).success).toBe(false);
  });
});

describe("expiry", () => {
  it("rejects writes at and after the deadline and auto-submits the sitting", async () => {
    const d = await prepareFull(db, full("2019", { minutes: 10 }), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await saveAnswers(db, id, { seq: 1, answers: ans("2019:1", "A") }, T0 + 9 * MIN);
    await expect(saveAnswers(db, id, { seq: 2, answers: ans("2019:2", "A") }, T0 + 10 * MIN)).rejects.toMatchObject({ code: "expired", status: 409 });
    const doc = await db.collection<SittingDoc>("sittings").findOne({ _id: d._id });
    expect(doc).toMatchObject({ status: "submitted", submitReason: "expired" });
    expect(doc!.answers["2019:2"]).toBeUndefined(); // the late write did not land
    expect(doc!.result!.correct).toBe(1);
  });
  it("submits with the deadline as the submit time, whenever it is noticed", async () => {
    const d = await prepareFull(db, full("2019", { minutes: 10 }), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await saveAnswers(db, id, { seq: 1, answers: ans("2019:1", "A") }, T0 + MIN);
    const doc = await getSitting(db, id, T0 + 500 * MIN); // reopened hours after the deadline
    expect(doc).toMatchObject({ status: "submitted", submitReason: "expired" });
    expect(doc.submittedAt!.getTime()).toBe(T0 + 10 * MIN);
    expect(toView(doc, T0 + 500 * MIN).phase).toBe("submitted");
  });
  it("finalizeExpired sweeps every overdue sitting", async () => {
    const a = await prepareFull(db, full("2019", { minutes: 5 }), T0);
    const b = await prepareFull(db, full("2019", { minutes: 500 }), T0);
    await startSitting(db, a._id.toHexString(), T0);
    await startSitting(db, b._id.toHexString(), T0);
    const n = await finalizeExpired(db, T0 + 6 * MIN);
    expect(n).toBeGreaterThanOrEqual(1);
    expect((await db.collection<SittingDoc>("sittings").findOne({ _id: a._id }))!.status).toBe("submitted");
    expect((await db.collection<SittingDoc>("sittings").findOne({ _id: b._id }))!.status).toBe("active");
    const active = await listSittings(db, { status: "active" }, T0 + 6 * MIN);
    expect(active.some((s) => s._id === b._id.toHexString())).toBe(true);
  });
});

describe("submit", () => {
  it("auto-marks from the key: positives, negative marking, NAT range, skipped", async () => {
    const d = await prepareFull(db, full(), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await saveAnswers(
      db,
      id,
      { seq: 1, answers: { ...ans("2019:1", "A"), ...ans("2019:6", "B"), ...ans("2019:11", "A"), ...ans("2019:36", "C"), ...ans("2019:40", "2.15") } },
      T0 + MIN,
    );
    const s = await submitSitting(db, id, T0 + 2 * MIN);
    const r = s.result!;
    // Q1 +1 (GA), Q6 wrong 2-mark -2/3 (GA), Q11 +1, Q36 wrong 2-mark -2/3, Q40 NAT correct +2 (2019 layout: CS 30 = 2 marks)
    expect(r.max).toBe(100);
    expect(r.score).toBeCloseTo(1 - 2 / 3 + 1 - 2 / 3 + 2, 5);
    expect(r.negative).toBeCloseTo(4 / 3, 5);
    expect([r.correct, r.wrong, r.skipped]).toEqual([3, 2, 60]);
    expect(s).toMatchObject({ status: "submitted", submitReason: "manual" });
    expect(s.submittedAt!.getTime()).toBe(T0 + 2 * MIN);
  });
  it("is idempotent: submitting again returns the same result and changes nothing", async () => {
    const d = await prepareFull(db, full(), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await saveAnswers(db, id, { seq: 1, answers: ans("2019:1", "A") }, T0 + MIN);
    const a = await submitSitting(db, id, T0 + 2 * MIN);
    const b = await submitSitting(db, id, T0 + 3 * MIN);
    const c = await submitSitting(db, id, T0 + 400 * MIN);
    expect(b.result).toEqual(a.result);
    expect(c.submittedAt!.getTime()).toBe(a.submittedAt!.getTime());
    expect(c.submitReason).toBe("manual");
  });
  it("concurrent submits all see one result (no double-scoring, no error)", async () => {
    const d = await prepareFull(db, full(), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await saveAnswers(db, id, { seq: 1, answers: ans("2019:1", "A") }, T0 + MIN);
    const results = await Promise.all(Array.from({ length: 8 }, () => submitSitting(db, id, T0 + 2 * MIN)));
    expect(new Set(results.map((r) => JSON.stringify(r.result))).size).toBe(1);
    expect(new Set(results.map((r) => r.submittedAt!.getTime())).size).toBe(1);
  });
  it("an autosave racing a submit is either in the result or rejected, never lost silently", async () => {
    for (let i = 0; i < 12; i++) {
      const d = await prepareFull(db, full(), T0);
      const id = d._id.toHexString();
      await startSitting(db, id, T0);
      const [save, sub] = await Promise.allSettled([saveAnswers(db, id, { seq: 5, answers: ans("2019:1", "A") }, T0 + MIN), submitSitting(db, id, T0 + 2 * MIN)]);
      const final = await db.collection<SittingDoc>("sittings").findOne({ _id: d._id });
      expect(final!.status).toBe("submitted");
      expect(sub.status).toBe("fulfilled");
      const saved = save.status === "fulfilled";
      // if the write was accepted, the stored result counts it; if rejected, the answer is not stored either
      expect(final!.result!.correct).toBe(saved && final!.answers["2019:1"] ? 1 : 0);
      if (!saved) expect((save as PromiseRejectedResult).reason).toBeInstanceOf(SittingError);
    }
  });
  it("rejects writes after a manual submit", async () => {
    const d = await prepareFull(db, full(), T0);
    const id = d._id.toHexString();
    await startSitting(db, id, T0);
    await submitSitting(db, id, T0 + MIN);
    await expect(saveAnswers(db, id, { seq: 1, answers: ans("2019:1", "A") }, T0 + 2 * MIN)).rejects.toMatchObject({ code: "submitted" });
  });
  it("cannot submit a sitting that never started", async () => {
    const d = await prepareFull(db, full(), T0);
    await expect(submitSitting(db, d._id.toHexString(), T0)).rejects.toMatchObject({ code: "not-started" });
  });
  it("unknown ids are a clean 404", async () => {
    await expect(getSitting(db, "nope")).rejects.toMatchObject({ status: 404 });
    await expect(getSitting(db, "0123456789abcdef01234567")).rejects.toMatchObject({ status: 404 });
  });
});

describe("drills", () => {
  const drill = (extra: Record<string, unknown> = {}) => ({ mode: "drill" as const, kind: "drill" as const, n: 20, minutes: 55, subject: "Networks", topics: ["TCP"], linkedPaperIds: ["2019", "2022"], today: "2027-01-01", ...extra });
  it("picks from linked papers only and freezes N questions with a timer", async () => {
    const d = await prepareDrill(db, drill(), "seed", T0);
    expect(d.qsnap).toHaveLength(20);
    expect(d.durationMs).toBe(55 * MIN);
    expect(new Set(d.qsnap.map((q) => q.paperId)).size).toBeGreaterThanOrEqual(1);
    expect(d.qsnap.every((q) => q.subject === "Networks" && q.topic === "TCP")).toBe(true);
    const only = await prepareDrill(db, drill({ linkedPaperIds: ["2022"] }), "seed", T0);
    expect(only.qsnap.every((q) => q.paperId === "2022")).toBe(true);
  });
  it("never serves a locked paper unless asked", async () => {
    await seedPaper("2024-cs1");
    const d = await prepareDrill(db, drill({ linkedPaperIds: ["2024-cs1"] }), "s", T0).catch((e) => e);
    expect(d).toBeInstanceOf(SittingError);
    expect(d.code).toBe("empty-pool");
    expect(d.message).toMatch(/2024-cs1/);
    const ok = await prepareDrill(db, drill({ linkedPaperIds: ["2024-cs1"], includeLocked: true }), "s", T0);
    expect(ok.qsnap.length).toBeGreaterThan(0);
    expect(ok.notes!.join(" ")).toMatch(/seen early/);
  });
  it("prefers questions not served in earlier submitted sittings", async () => {
    await seedPaper("2020"); // a paper no earlier test has served
    const first = await prepareDrill(db, drill({ n: 10, linkedPaperIds: ["2020"] }), "a", T0);
    const id = first._id.toHexString();
    await startSitting(db, id, T0);
    await submitSitting(db, id, T0 + MIN);
    const seen = new Set(first.qsnap.map((q) => q.qid));
    const second = await prepareDrill(db, drill({ n: 10, linkedPaperIds: ["2020"] }), "b", T0 + 5 * MIN);
    expect(second.qsnap.filter((q) => seen.has(q.qid))).toHaveLength(0);
  });
  it("excludes out-of-syllabus questions", async () => {
    await seedPaper("2021-set1", { topic: ["Networks", "UDP"] }); // UDP is out of the 2027 syllabus
    const d = await prepareDrill(db, drill({ topics: undefined, linkedPaperIds: ["2021-set1"] }), "s", T0).catch((e) => e);
    expect(d).toBeInstanceOf(SittingError);
  });
  it("explains an empty pool when nothing is linked", async () => {
    await expect(prepareDrill(db, drill({ linkedPaperIds: [] }), "s", T0)).rejects.toThrow(/No papers are linked/);
  });
});
