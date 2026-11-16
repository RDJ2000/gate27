import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, ObjectId, type Db } from "mongodb";
import { ensureIndexes } from "@/lib/indexes";
import { applyKeys } from "@/lib/server/keys";
import { putQuestions } from "@/lib/server/questions";
import { defaultsFor } from "@/core/papers";
import { prepareFull, prepareDrill, saveAnswers, startSitting, submitSitting, type SittingDoc } from "@/lib/server/sittings";
import { listErrors, prepareWeeklyResolve, saveError, setResolved, unloggedCount, weeklyResolveList, ErrorIn } from "@/lib/server/errorLog";
import { dashboardData } from "@/lib/server/dashboard";
import { COLLECTIONS, clearCollections, exportPage, importDocs } from "@/lib/server/dataIO";
import { loadSlots, planTick } from "@/lib/server/plan";

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const region = { page: 1, x: 0.05, y: 0.1, w: 0.9, h: 0.2 };
const T0 = Date.UTC(2026, 10, 20, 6, 0, 0);
const MIN = 60_000;
const DAY = 86_400_000;

async function seedPaper(paperId: string) {
  const items = Array.from({ length: 65 }, (_, i) => {
    const n = i + 1;
    const d = defaultsFor("q65", n);
    const [subject, topic] = d.section === "GA" ? ["Aptitude", null] : n % 2 ? ["Networks", "TCP"] : ["Operating system", "Deadlock"];
    return { number: n, q: { section: d.section, marks: d.marks, type: "MCQ" as const, regions: [region], subject, topic } };
  });
  await putQuestions(db, paperId, items);
  await applyKeys(db, paperId, items.map((i) => ({ number: i.number, key: { kind: "mcq" as const, answer: "A" } })));
}

/** Sit a full paper answering `right` questions correctly and the rest wrong or skipped. */
async function sitFull(paperId: string, at: number, opts: { right?: (n: number) => boolean; skip?: (n: number) => boolean } = {}): Promise<SittingDoc> {
  const d = await prepareFull(db, { mode: "full", paperId, linkedPaperIds: [paperId] }, at);
  const id = d._id.toHexString();
  await startSitting(db, id, at);
  const answers: Record<string, { response: string | null; marked: boolean; visited: boolean; timeMs: number }> = {};
  for (const q of d.qsnap) {
    if (opts.skip?.(q.number)) continue;
    answers[q.qid] = { response: opts.right?.(q.number) ? "A" : "B", marked: false, visited: true, timeMs: q.number === 40 ? 5 * MIN : 30_000 };
  }
  if (Object.keys(answers).length) await saveAnswers(db, id, { seq: at, answers }, at + MIN);
  return submitSitting(db, id, at + 2 * MIN);
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await new MongoClient(mongod.getUri()).connect();
  db = client.db("s7");
  await ensureIndexes(db);
  await seedPaper("2022");
  await seedPaper("2023");
});
afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

let first: SittingDoc;
describe("error log", () => {
  it("accepts only wrong or skipped questions of a submitted sitting, with subject and topic taken from the question", async () => {
    first = await sitFull("2022", T0, { right: (n) => n % 3 === 0, skip: (n) => n === 7 });
    const id = first._id.toHexString();
    const wrong = first.result!.perQuestion.find(([, st]) => st === "wrong")![0];
    const right = first.result!.perQuestion.find(([, st]) => st === "correct")![0];
    const skipped = first.result!.perQuestion.find(([, st]) => st === "skipped")![0];
    const e = await saveError(db, { sittingId: id, qid: wrong, cause: "calc", fix: "Recompute the carry." }, T0);
    expect(e).toMatchObject({ _id: `${id}:${wrong}`, questionId: wrong, paperId: "2022", cause: "calc", fix: "Recompute the carry." });
    expect(e.subject).not.toBeNull();
    await expect(saveError(db, { sittingId: id, qid: right, cause: "calc", fix: "" }, T0)).rejects.toMatchObject({ code: "not-an-error" });
    await expect(saveError(db, { sittingId: id, qid: "2023:1", cause: "calc", fix: "" }, T0)).rejects.toMatchObject({ code: "unknown-question" });
    expect((await saveError(db, { sittingId: id, qid: skipped, cause: "time", fix: "" }, T0)).cause).toBe("time");
  });
  it("saving again edits the same entry instead of duplicating it", async () => {
    const id = first._id.toHexString();
    const wrong = first.result!.perQuestion.find(([, st]) => st === "wrong")![0];
    const a = await saveError(db, { sittingId: id, qid: wrong, cause: "concept", fix: "Revise Banker's algorithm." }, T0 + 1000);
    expect(a.cause).toBe("concept");
    expect((await listErrors(db, { sittingId: id })).filter((x) => x.questionId === wrong)).toHaveLength(1);
    expect(a.createdAt.getTime()).toBe(T0);
    expect(a.updatedAt.getTime()).toBe(T0 + 1000);
  });
  it("refuses an unsubmitted sitting", async () => {
    const d = await prepareFull(db, { mode: "full", paperId: "2023", linkedPaperIds: ["2023"] }, T0);
    await expect(saveError(db, { sittingId: d._id.toHexString(), qid: d.qsnap[0].qid, cause: "calc", fix: "" })).rejects.toMatchObject({ code: "not-submitted" });
  });
  it("validates the request and counts mistakes not yet logged", async () => {
    expect(ErrorIn.safeParse({ sittingId: "x", qid: "a:1", cause: "calc", fix: "" }).success).toBe(false);
    expect(ErrorIn.safeParse({ sittingId: "0123456789abcdef01234567", qid: "a:1", cause: "lazy", fix: "" }).success).toBe(false);
    expect(ErrorIn.safeParse({ sittingId: "0123456789abcdef01234567", qid: "a:1", cause: "calc", fix: "x".repeat(300) }).success).toBe(false);
    const total = first.result!.perQuestion.filter(([, st]) => st === "wrong" || st === "skipped").length;
    expect(await unloggedCount(db, first._id.toHexString())).toBe(total - 2);
  });
  it("filters by status, subject and cause, and resolves", async () => {
    const all = await listErrors(db);
    expect(all).toHaveLength(2);
    expect((await listErrors(db, { cause: "time" })).length).toBe(1);
    const e = all[0];
    expect(await setResolved(db, e._id, true, T0)).toBe(true);
    expect((await listErrors(db, { status: "open" })).map((x) => x._id)).not.toContain(e._id);
    expect((await listErrors(db, { status: "resolved" })).map((x) => x._id)).toEqual([e._id]);
    expect(await setResolved(db, e._id, false)).toBe(true);
    expect(await listErrors(db, { status: "resolved" })).toHaveLength(0);
    expect(await setResolved(db, "missing", true)).toBe(false);
  });
});

describe("weekly re-solve", () => {
  it("lists open errors from the last week, newest first, one per question", async () => {
    const id = first._id.toHexString();
    // log the rest of the mistakes
    for (const [qid, st] of first.result!.perQuestion) if (st === "wrong" || st === "skipped") await saveError(db, { sittingId: id, qid, cause: "guess", fix: "" }, T0 + 5 * MIN);
    const week = await weeklyResolveList(db, { days: 7 }, T0 + 2 * DAY);
    expect(week.length).toBeGreaterThan(10);
    expect(new Set(week.map((e) => e.questionId)).size).toBe(week.length);
    // two weeks later nothing is "recent", so it falls back to all open errors rather than an empty list
    const later = await weeklyResolveList(db, { days: 7 }, T0 + 20 * DAY);
    expect(later.length).toBe(week.length);
  });
  it("builds a re-solve sitting from linked papers only and says what it left out", async () => {
    const d = await prepareWeeklyResolve(db, { linkedPaperIds: ["2022"], n: 10 }, T0 + DAY);
    expect(d).toMatchObject({ kind: "resolve", title: "Weekly re-solve", status: "prepared" });
    expect(d.qsnap).toHaveLength(10);
    expect(d.qsnap.every((q) => q.paperId === "2022")).toBe(true);
    await expect(prepareWeeklyResolve(db, { linkedPaperIds: ["2019"] })).rejects.toMatchObject({ code: "not-linked" });
  });
  it("getting a mistake right in a re-solve closes its error-log entry", async () => {
    const d = await prepareWeeklyResolve(db, { linkedPaperIds: ["2022"], n: 5 }, T0 + DAY);
    const id = d._id.toHexString();
    await startSitting(db, id, T0 + DAY);
    const [a, b] = d.qsnap;
    await saveAnswers(db, id, { seq: 1, answers: { [a.qid]: { response: "A", marked: false, visited: true, timeMs: 1000 }, [b.qid]: { response: "B", marked: false, visited: true, timeMs: 1000 } } }, T0 + DAY + MIN);
    await submitSitting(db, id, T0 + DAY + 2 * MIN);
    const resolved = (await listErrors(db, { status: "resolved" })).map((e) => e.questionId);
    expect(resolved).toContain(a.qid);
    expect(resolved).not.toContain(b.qid);
    // a second submit does not change anything
    await submitSitting(db, id, T0 + DAY + 3 * MIN);
    expect((await listErrors(db, { status: "resolved" })).length).toBe(resolved.length);
  });
});

describe("dashboard", () => {
  it("shows the trend against the target, losses, topic accuracy, causes and plan progress", async () => {
    await sitFull("2023", T0 + 3 * DAY, { right: (n) => n <= 50 });
    const day = (await loadSlots(db)).find((s) => s.day === 1)!;
    await planTick(db, day.day, { kind: "study" }, true);
    const d = await dashboardData(db, "2026-11-20");
    expect(d.target).toBe(70);
    expect(d.trend.map((p) => p.paperId)).toEqual(["2022", "2023"]);
    expect(d.trend[1].score).toBeGreaterThan(d.trend[0].score);
    expect(d.lostFull[0].lost).toBeGreaterThan(0);
    expect(d.lostAll.length).toBeGreaterThan(0);
    expect(d.topics.length).toBeGreaterThan(0);
    expect(d.topics[0].accuracy).toBeLessThanOrEqual(d.topics[d.topics.length - 1].accuracy);
    expect(d.causes.map((c) => c.cause)).toEqual(["concept", "calc", "misread", "time", "guess"]);
    expect(d.causes.reduce((s, c) => s + c.count, 0)).toBe(d.openErrors + d.resolvedErrors);
    expect(d.plan).toMatchObject({ total: 85, done: 0, calendarDaysToExam: 78, examDate: "2027-02-06" });
    expect(d.plan.daysLeftWithWork).toBeGreaterThan(0);
    expect(d.totals.sittings).toBeGreaterThanOrEqual(3);
    expect(d.weakest).toHaveLength(2);
  });
});

describe("export and import", () => {
  it("round-trips every collection, keeping ObjectIds, dates and nesting", async () => {
    const dump: Record<string, unknown[]> = {};
    for (const name of COLLECTIONS) {
      let skip: number | null = 0;
      dump[name] = [];
      while (skip !== null) {
        const page = await exportPage(db, name, skip);
        dump[name].push(...page.docs);
        skip = page.next;
      }
    }
    const originalSittings = await db.collection("sittings").find().sort({ _id: 1 }).toArray();
    expect(dump.sittings).toHaveLength(originalSittings.length);
    expect(dump.questions.length).toBeGreaterThanOrEqual(130);
    // documents are plain JSON (safe to send over HTTP and save to a file)
    const wire = JSON.parse(JSON.stringify(dump));

    await clearCollections(db, [...COLLECTIONS]);
    expect(await db.collection("sittings").countDocuments()).toBe(0);
    for (const name of COLLECTIONS) {
      for (let i = 0; i < wire[name].length; i += 100) await importDocs(db, name, wire[name].slice(i, i + 100));
    }
    const restored = await db.collection("sittings").find().sort({ _id: 1 }).toArray();
    expect(restored).toHaveLength(originalSittings.length);
    expect(restored[0]._id).toBeInstanceOf(ObjectId);
    expect(restored[0]._id.toHexString()).toBe(originalSittings[0]._id.toHexString());
    expect(restored[0].submittedAt).toBeInstanceOf(Date);
    expect(restored[0].submittedAt.getTime()).toBe(originalSittings[0].submittedAt.getTime());
    expect(restored[0].result.score).toBe(originalSittings[0].result.score);
    expect(restored[0].qsnap[0].regions).toEqual(originalSittings[0].qsnap[0].regions);
    expect((await listErrors(db)).length).toBeGreaterThan(10);
    expect((await dashboardData(db, "2026-11-20")).trend).toHaveLength(2);
  });
  it("importing twice is harmless (upsert by _id)", async () => {
    const page = await exportPage(db, "papers", 0);
    const before = await db.collection("papers").countDocuments();
    await importDocs(db, "papers", page.docs as Record<string, unknown>[]);
    await importDocs(db, "papers", page.docs as Record<string, unknown>[]);
    expect(await db.collection("papers").countDocuments()).toBe(before);
  });
  it("rejects unknown collections and documents without an _id", async () => {
    await expect(importDocs(db, "loginAttempts", [{ _id: "x" }])).rejects.toThrow(/Unknown collection/);
    await expect(importDocs(db, "papers", [{ title: "no id" }])).rejects.toThrow(/no _id/);
    await expect(clearCollections(db, ["loginAttempts"])).rejects.toThrow(/Unknown collection/);
    expect(await importDocs(db, "papers", [])).toBe(0);
  });
  it("never exports login attempts", () => {
    expect(COLLECTIONS).not.toContain("loginAttempts" as never);
  });
});

describe("drill after restore still works", () => {
  it("prepares a drill from restored data", async () => {
    const d = await prepareDrill(db, { mode: "drill", kind: "drill", n: 5, minutes: 10, subject: "Networks", linkedPaperIds: ["2022"], today: "2026-11-20" }, "s", T0);
    expect(d.qsnap.length).toBe(5);
  });
});
