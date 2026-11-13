import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, type Db } from "mongodb";
import { ensureIndexes } from "@/lib/indexes";
import { createCustomPaper, linkPaper, listPapers, seedPapers } from "@/lib/server/papers";
import { QuestionBatchIn, QuestionIn, listQuestions, putQuestions } from "@/lib/server/questions";

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const region = { page: 1, x: 0.05, y: 0.1, w: 0.9, h: 0.2 };
const q = { section: "CS" as const, marks: 1, type: "MCQ" as const, regions: [region] };

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await new MongoClient(mongod.getUri()).connect();
  db = client.db("t2");
  await ensureIndexes(db);
});
afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

describe("papers", () => {
  it("seeds the 15 official papers idempotently", async () => {
    await seedPapers(db);
    await seedPapers(db);
    const list = await listPapers(db);
    expect(list.filter((p) => p.kind === "official")).toHaveLength(15);
    expect(list[0]._id).toBe("2017-set1");
    expect(list.find((p) => p._id === "2021-set1")?.format).toBe("q65");
  });
  it("links with hash, page count and filename only", async () => {
    const sha = "a".repeat(64);
    const p = await linkPaper(db, "2018", { sha256: sha, pageCount: 28, filename: "GATE2018.pdf" });
    expect(p).toMatchObject({ sha256: sha, pageCount: 28, filename: "GATE2018.pdf" });
    expect(Object.keys(p!).sort()).toEqual(["_id", "createdAt", "filename", "format", "kind", "pageCount", "set", "sha256", "title", "year"]);
  });
  it("creates custom sources", async () => {
    const c = await createCustomPaper(db, "  Practice set A ");
    expect(c.kind).toBe("custom");
    expect(c._id).toMatch(/^custom-[0-9a-f]{8}$/);
    expect(c.title).toBe("Practice set A");
  });
});

describe("questions", () => {
  it("validates input", () => {
    expect(QuestionIn.safeParse(q).success).toBe(true);
    expect(QuestionIn.safeParse({ ...q, regions: [] }).success).toBe(false);
    expect(QuestionIn.safeParse({ ...q, regions: [{ ...region, w: 2 }] }).success).toBe(false);
    expect(QuestionIn.safeParse({ ...q, type: "XYZ" }).success).toBe(false);
    expect(QuestionIn.safeParse({ ...q, subject: "Networks", topic: "Pointers" }).success).toBe(false);
    expect(QuestionIn.safeParse({ ...q, subject: "Networks", topic: "TCP" }).success).toBe(true);
    expect(QuestionBatchIn.safeParse([]).success).toBe(false);
  });
  it("upserts without touching the answer key, and records the 2027 syllabus flag", async () => {
    await putQuestions(db, "2018", [{ number: 3, q: { ...q, subject: "Networks", topic: "UDP" } }]);
    await db.collection("questions").updateOne({ _id: "2018:3" as never }, { $set: { key: { kind: "mcq", answer: "B" } } });
    await putQuestions(db, "2018", [{ number: 3, q: { ...q, marks: 2, regions: [region, { ...region, page: 2 }] } }]);
    const [doc] = await listQuestions(db, "2018");
    expect(doc).toMatchObject({ _id: "2018:3", paperId: "2018", number: 3, marks: 2, key: { kind: "mcq", answer: "B" }, subject: "Networks", topic: "UDP", inSyllabus2027: false });
    expect(doc.regions).toHaveLength(2);
  });
  it("new questions start untagged and unkeyed; list shows counts", async () => {
    await putQuestions(db, "2018", [{ number: 4, q }, { number: 5, q: { ...q, subject: "Aptitude" } }]);
    const qs = await listQuestions(db, "2018");
    expect(qs.map((x) => x.number)).toEqual([3, 4, 5]);
    expect(qs[1]).toMatchObject({ key: null, subject: null, topic: null, inSyllabus2027: true });
    const p = (await listPapers(db)).find((x) => x._id === "2018")!;
    expect([p.markedCount, p.keyedCount, p.taggedCount]).toEqual([3, 1, 2]);
  });
  it("rejects a duplicate number only via upsert semantics (same id overwrites)", async () => {
    await putQuestions(db, "2018", [{ number: 4, q: { ...q, marks: 2 } }]);
    expect((await listQuestions(db, "2018")).filter((x) => x.number === 4)).toHaveLength(1);
  });
  it("clearing regions on re-mark keeps keys and tags", async () => {
    await linkPaper(db, "2018", { sha256: "b".repeat(64), pageCount: 28, filename: "new.pdf", clearRegions: true });
    const qs = await listQuestions(db, "2018");
    expect(qs.every((x) => x.regions.length === 0)).toBe(true);
    expect(qs[0].key).toEqual({ kind: "mcq", answer: "B" });
    expect((await listPapers(db)).find((x) => x._id === "2018")!.markedCount).toBe(0);
  });
});
