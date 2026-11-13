import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, type Db } from "mongodb";
import { ensureIndexes } from "@/lib/indexes";
import { applyKeys } from "@/lib/server/keys";
import { putQuestions } from "@/lib/server/questions";
import { defaultsFor } from "@/core/papers";
import { generatePlan } from "@/core/plan/generate";
import { loadSlots, mistakeQids, paperReadiness, planMove, planSkip, planTick, startPlanSitting, syncPlan, weakestSubjects, PlanError } from "@/lib/server/plan";
import { saveAnswers, startSitting, submitSitting, SittingError } from "@/lib/server/sittings";

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const region = { page: 1, x: 0.05, y: 0.1, w: 0.9, h: 0.2 };
const T0 = Date.UTC(2026, 10, 13, 6, 0, 0);
const MIN = 60_000;

type Tagger = (n: number, section: "GA" | "CS") => [string | null, string | null];
async function seedPaper(paperId: string, tag: Tagger) {
  const format = Number(paperId.slice(0, 4)) <= 2020 ? "ga-cs" : "q65";
  const items = Array.from({ length: 65 }, (_, i) => {
    const n = i + 1;
    const d = defaultsFor(format, n);
    const [subject, topic] = tag(n, d.section);
    return { number: n, q: { section: d.section, marks: d.marks, type: "MCQ" as const, regions: [region], subject, topic } };
  });
  await putQuestions(db, paperId, items);
  await applyKeys(db, paperId, items.map((i) => ({ number: i.number, key: { kind: "mcq" as const, answer: "A" } })));
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await new MongoClient(mongod.getUri()).connect();
  db = client.db("planserver");
  await ensureIndexes(db);
});
afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

describe("plan storage", () => {
  it("seeds the 85 days once and is idempotent", async () => {
    const a = await loadSlots(db);
    const b = await loadSlots(db);
    expect(a).toHaveLength(85);
    expect(b).toEqual(a);
    expect(await db.collection("planDays").countDocuments()).toBe(85);
    expect(a[0]).toMatchObject({ day: 1, date: "2026-11-13", status: "pending" });
  });

  it("does not roll anything on the first day", async () => {
    const s = await syncPlan(db, "2026-11-13");
    expect(s.rolledNow).toEqual({ moved: 0, lapsed: 0 });
    expect(s.health.behind).toBe(0);
    expect(s.slots[0].content!.origDate).toBe("2026-11-13");
  });

  it("rolls missed days forward, saves it, and keeps every full-paper date", async () => {
    const fixedBefore = (await loadSlots(db)).filter((s) => s.fixed).map((s) => [s.day, s.content!.sittings[0]?.paperId ?? null]);
    const s = await syncPlan(db, "2026-11-18");
    expect(s.rolledNow.moved).toBe(4); // 13, 15, 16, 17 Nov (14 Nov is the fixed baseline)
    expect(s.health.missedFixed).toEqual([2]);
    const stored = await loadSlots(db);
    expect(stored.filter((x) => x.fixed).map((x) => [x.day, x.content!.sittings[0]?.paperId ?? null])).toEqual(fixedBefore);
    expect(stored.find((x) => x.date === "2026-11-13")!.status).toBe("missed");
    expect(stored.find((x) => x.date === "2026-11-18")!.content!.origDate).toBe("2026-11-13");
  });

  it("is idempotent across repeated loads on the same day, and the lapsed list persists", async () => {
    const a = await syncPlan(db, "2026-11-18");
    expect(a.rolledNow).toEqual({ moved: 0, lapsed: 0 });
    const lapsedAfterFirst = a.lapsed.length;
    expect(lapsedAfterFirst).toBeGreaterThan(0); // Phase 1 had no spare days
    const b = await syncPlan(db, "2026-11-18");
    expect(b.lapsed).toHaveLength(lapsedAfterFirst);
    expect(b.slots).toEqual(a.slots);
  });
});

describe("tick, skip, move", () => {
  it("ticks persist and a fully ticked day becomes done", async () => {
    const before = (await loadSlots(db)).find((s) => s.date === "2026-11-18")!;
    await planTick(db, before.day, { kind: "study" }, true);
    for (const k of before.content!.sittings) await planTick(db, before.day, { kind: "sitting", slot: k.slot }, true);
    await planTick(db, before.day, { kind: "errorLog" }, true);
    expect((await loadSlots(db)).find((s) => s.day === before.day)!.status).toBe("done");
  });
  it("skip and move work and persist; fixed days need confirmation", async () => {
    const slots = await loadSlots(db);
    const a = slots.find((s) => s.date === "2026-11-20")!;
    const b = slots.find((s) => s.date === "2026-11-21")!;
    await planMove(db, a.day, b.day, "2026-11-18");
    const after = await loadSlots(db);
    expect(after.find((s) => s.day === a.day)!.content!.origDay).toBe(b.content!.origDay);
    expect(after.find((s) => s.day === b.day)!.content!.origDay).toBe(a.content!.origDay);
    await expect(planMove(db, a.day, 49, "2026-11-18")).rejects.toBeInstanceOf(PlanError);
    await planSkip(db, b.day);
    expect((await loadSlots(db)).find((s) => s.day === b.day)!.status).toBe("skipped");
  });
});

describe("starting plan sittings", () => {
  it("a Phase 1 drill uses the day's syllabus topics and only linked papers", async () => {
    await seedPaper("2019", (n, sec) => (sec === "GA" ? ["Aptitude", null] : n % 4 === 0 ? ["Programming and DS", "Pointers"] : n % 4 === 1 ? ["Programming and DS", "Recursion"] : n % 4 === 2 ? ["Discrete maths", "Graph theory"] : ["Networks", "TCP"]));
    const slots = await loadSlots(db);
    const day = slots.find((s) => s.content?.origDate === "2026-11-13")!; // the 13 Nov content: pointers, recursion
    const v = await startPlanSitting(db, day.day, 1, { linkedPaperIds: ["2019"], today: "2026-11-18", seed: "t" }, T0);
    expect(v.kind).toBe("drill");
    expect(v.qsnap.length).toBeGreaterThan(0);
    expect(v.qsnap.every((q) => q.subject === "Programming and DS" && ["Pointers", "Recursion"].includes(q.topic!))).toBe(true);
    expect(v.planDayId).toBe(day.day);
    const linked = (await loadSlots(db)).find((s) => s.day === day.day)!.content!.sittings[0];
    expect(linked.sittingId).toBe(v._id);
  });

  it("asking again resumes the same sitting instead of making another", async () => {
    const slots = await loadSlots(db);
    const day = slots.find((s) => s.content?.origDate === "2026-11-13")!;
    const a = await startPlanSitting(db, day.day, 1, { linkedPaperIds: ["2019"], today: "2026-11-18" }, T0);
    const b = await startPlanSitting(db, day.day, 1, { linkedPaperIds: ["2019"], today: "2026-11-18" }, T0 + MIN);
    expect(b._id).toBe(a._id);
  });

  it("a maths sprint filters on the plan's maths topic", async () => {
    await seedPaper("2020", (n, sec) => (sec === "GA" ? ["Aptitude", null] : n % 3 === 0 ? ["Engineering maths", "Linear algebra"] : n % 3 === 1 ? ["Engineering maths", "Probability"] : ["Discrete maths", "Graph theory"]));
    const slots = await loadSlots(db);
    const sprintDay = slots.find((s) => s.content?.sittings[1]?.mathsTopic === "Linear algebra" && s.status === "pending" && s.date >= "2026-11-18")!;
    const v = await startPlanSitting(db, sprintDay.day, 2, { linkedPaperIds: ["2020"], today: "2026-11-18" }, T0);
    expect(v.kind).toBe("sprint");
    expect(v.qsnap.every((q) => q.topic === "Linear algebra")).toBe(true);
  });

  it("submitting the sitting ticks it done in the plan on the next sync", async () => {
    const slots = await loadSlots(db);
    const day = slots.find((s) => s.content?.origDate === "2026-11-13")!;
    const id = day.content!.sittings[0].sittingId!;
    await startSitting(db, id, T0);
    await submitSitting(db, id, T0 + MIN);
    const s = await syncPlan(db, "2026-11-18");
    expect(s.slots.find((x) => x.day === day.day)!.content!.sittings[0].done).toBe(true);
  });

  it("a full paper day needs the paper marked, keyed and linked, and says what is missing", async () => {
    const baseline = (await loadSlots(db)).find((s) => s.day === 2)!;
    await expect(startPlanSitting(db, 2, 1, { linkedPaperIds: [], today: "2026-11-14" }, T0)).rejects.toMatchObject({ code: "not-linked" });
    await expect(startPlanSitting(db, 2, 1, { linkedPaperIds: ["2026-cs1"], today: "2026-11-14" }, T0)).rejects.toMatchObject({ code: "not-ready" });
    expect(baseline.content!.sittings[0].paperId).toBe("2026-cs1");
    const r = await paperReadiness(db, ["2026-cs1", "2019"]);
    expect(r["2026-cs1"]).toMatchObject({ ok: false, marked: 0 });
    expect(r["2019"]).toMatchObject({ ok: true, marked: 65, keyed: 65 });

    await seedPaper("2026-cs1", (_n, sec) => (sec === "GA" ? ["Aptitude", null] : ["Networks", "TCP"]));
    const v = await startPlanSitting(db, 2, 1, { linkedPaperIds: ["2026-cs1"], today: "2026-11-14" }, T0);
    expect(v.kind).toBe("full");
    expect(v.qsnap).toHaveLength(65);
    expect(v.durationMs).toBe(180 * MIN);
    expect(v.title).toMatch(/2026 CS-1/);
  });

  it("unknown or empty slots are clean errors", async () => {
    await expect(startPlanSitting(db, 2, 2, { linkedPaperIds: [], today: "2026-11-14" }, T0)).rejects.toBeInstanceOf(SittingError); // baseline has no sitting 2
    await expect(startPlanSitting(db, 999, 1, { linkedPaperIds: [], today: "2026-11-14" }, T0)).rejects.toMatchObject({ status: 404 });
  });
});

describe("weakest subjects and mistakes", () => {
  it("ranks by marks lost per mark offered, from submitted results", async () => {
    // a fresh sitting where every Networks question is wrong and everything else is right
    const slots = await loadSlots(db);
    const baseline = slots.find((s) => s.day === 2)!;
    const id = baseline.content!.sittings[0].sittingId!;
    await startSitting(db, id, T0);
    const doc = await db.collection("sittings").findOne({ _id: new (await import("mongodb")).ObjectId(id) });
    const answers: Record<string, { response: string; marked: boolean; visited: boolean; timeMs: number }> = {};
    for (const q of doc!.qsnap as { qid: string; subject: string }[]) answers[q.qid] = { response: q.subject === "Networks" ? "B" : "A", marked: false, visited: true, timeMs: 1000 };
    await saveAnswers(db, id, { seq: 1, answers }, T0 + 2 * MIN);
    await submitSitting(db, id, T0 + 3 * MIN);
    const weak = await weakestSubjects(db, 2);
    expect(weak[0]).toBe("Networks");
    expect(weak).toHaveLength(2);
  });
  it("lists wrong and skipped questions, most recent first, optionally for one paper", async () => {
    const all = await mistakeQids(db);
    expect(all.length).toBeGreaterThan(0);
    const own = await mistakeQids(db, "2026-cs1");
    expect(own.every((q) => q.startsWith("2026-cs1:"))).toBe(true);
    expect(own.length).toBeGreaterThan(0);
  });
  it("a re-solve day builds its sitting from the paper's mistakes", async () => {
    await seedPaper("2017-set2", () => ["Networks", "TCP"]);
    const day = (await loadSlots(db)).find((s) => s.content?.sittings.some((k) => k.kind === "resolve" && k.paperId === "2026-cs1"))!; // 14 Jan re-solve of the 13 Jan attempt
    const v = await startPlanSitting(db, day.day, day.content!.sittings.find((k) => k.kind === "resolve")!.slot, { linkedPaperIds: ["2026-cs1"], today: "2027-01-14" }, T0);
    expect(v.kind).toBe("resolve");
    expect(v.qsnap.length).toBeGreaterThan(0);
    expect(v.qsnap.length).toBeLessThanOrEqual(15);
    expect(v.qsnap.every((q) => q.paperId === "2026-cs1")).toBe(true);
    expect(v.title).toMatch(/Re-solve 2026 CS-1/);
  });
});

describe("generator and storage agree", () => {
  it("the stored plan still has the generator's full-paper dates", async () => {
    const gen = generatePlan().filter((d) => d.sittings.some((k) => k.kind === "fullPaper")).map((d) => `${d.date}:${d.sittings[0].paperId}`);
    const stored = (await loadSlots(db)).filter((s) => s.fixed && s.content?.sittings[0]?.kind === "fullPaper").map((s) => `${s.date}:${s.content!.sittings[0].paperId}`);
    expect(stored).toEqual(gen);
  });
});
