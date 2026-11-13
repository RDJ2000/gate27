import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, type Db } from "mongodb";
import { ensureIndexes } from "@/lib/indexes";
import { ImportFile, type ImportFileT } from "@/core/importFile";
import { SUBJECTS } from "@/core/syllabus";
import { ImportError, importPaper } from "@/lib/server/importer";
import { listPapers } from "@/lib/server/papers";
import { listQuestions, putQuestions } from "@/lib/server/questions";

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;

const region = { page: 1, x: 0.05, y: 0.1, w: 0.9, h: 0.2 };
const mk = (number: number, over: Partial<ImportFileT["questions"][number]> = {}): ImportFileT["questions"][number] => ({
  number,
  section: number <= 10 ? "GA" : "CS",
  marks: number <= 5 ? 1 : 2,
  type: "MCQ",
  regions: [region],
  key: { kind: "mcq", answer: "A" },
  subject: number <= 10 ? "Aptitude" : "Networks",
  topic: number <= 10 ? null : "TCP",
  tagConfidence: 0.7,
  ...over,
});
const file = (over: Partial<ImportFileT> = {}): ImportFileT => ({
  version: 1,
  paperId: "2024-cs1",
  format: "q65",
  filename: "CS124S5.pdf",
  sha256: "a".repeat(64),
  pageCount: 36,
  questions: [mk(1), mk(11), mk(12, { key: { kind: "nat", min: 2, max: 2, alt: [{ min: 4, max: 4 }] }, type: "NAT" })],
  ...over,
});

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await new MongoClient(mongod.getUri()).connect();
  db = client.db("imp");
  await ensureIndexes(db);
});
afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

describe("importPaper", () => {
  it("stores regions, keys, tags and the file hash", async () => {
    const r = await importPaper(db, file());
    expect(r).toMatchObject({ paperId: "2024-cs1", questions: 3, keys: 3, tagsApplied: 3, tagsKeptManual: 0, regionsKept: 0, hashChanged: false });
    const qs = await listQuestions(db, "2024-cs1");
    expect(qs.map((q) => q.number)).toEqual([1, 11, 12]);
    expect(qs[1]).toMatchObject({ subject: "Networks", topic: "TCP", tagSource: "auto", inSyllabus2027: true, key: { kind: "mcq", answer: "A" } });
    expect(qs[2].key).toEqual({ kind: "nat", min: 2, max: 2, alt: [{ min: 4, max: 4 }] });
    const p = (await listPapers(db)).find((x) => x._id === "2024-cs1")!;
    expect(p).toMatchObject({ sha256: "a".repeat(64), pageCount: 36, filename: "CS124S5.pdf", markedCount: 3, keyedCount: 3, taggedCount: 3 });
  });
  it("is idempotent", async () => {
    await importPaper(db, file());
    await importPaper(db, file());
    expect(await listQuestions(db, "2024-cs1")).toHaveLength(3);
  });
  it("keeps manual tags and adjusted regions on re-import, but updates keys", async () => {
    // the user retags Q11 by hand and nudges its region in the mark tool
    await putQuestions(db, "2024-cs1", [{ number: 11, q: { section: "CS", marks: 2, type: "MCQ", regions: [{ ...region, y: 0.2 }], subject: "Operating system", topic: "Deadlock", tagSource: "manual" } }]);
    const r = await importPaper(db, file({ questions: [mk(1), mk(11, { key: { kind: "mcq", answer: "C" } }), mk(12)] }));
    expect(r.tagsKeptManual).toBe(1);
    expect(r.regionsKept).toBe(3);
    const q11 = (await listQuestions(db, "2024-cs1")).find((q) => q.number === 11)!;
    expect(q11).toMatchObject({ subject: "Operating system", topic: "Deadlock", tagSource: "manual", key: { kind: "mcq", answer: "C" } });
    expect(q11.regions[0].y).toBe(0.2);
  });
  it("overwrites regions only when asked", async () => {
    await importPaper(db, file(), { overwriteRegions: true });
    const q11 = (await listQuestions(db, "2024-cs1")).find((q) => q.number === 11)!;
    expect(q11.regions[0].y).toBe(0.1);
    expect(q11.subject).toBe("Operating system"); // still manual
  });
  it("treats an old hand-set tag with no tagSource as manual", async () => {
    await db.collection("questions").updateOne({ _id: "2024-cs1:1" as never }, { $set: { subject: "Discrete maths", topic: null }, $unset: { tagSource: "" } });
    const r = await importPaper(db, file());
    expect(r.tagsKeptManual).toBeGreaterThanOrEqual(1);
    expect((await listQuestions(db, "2024-cs1"))[0].subject).toBe("Discrete maths");
  });
  it("reports a changed hash and rejects unknown papers or bad numbers", async () => {
    expect((await importPaper(db, file({ sha256: "b".repeat(64) }))).hashChanged).toBe(true);
    await expect(importPaper(db, file({ paperId: "1999" }))).rejects.toBeInstanceOf(ImportError);
    await expect(importPaper(db, file({ questions: [mk(66)] }))).rejects.toThrow(/1\.\.65/);
  });
  it("drops invalid subject/topic pairs instead of storing them", async () => {
    await importPaper(db, file({ paperId: "2025-cs1", questions: [mk(11, { subject: "Networks", topic: "Pointers" })] }));
    const q = (await listQuestions(db, "2025-cs1"))[0];
    expect(q.subject).toBeNull();
  });
});

describe("extractor output (if present on this machine)", () => {
  it("every local-data paper.json validates and contains no question text", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const dir = path.resolve("local-data");
    if (!fs.existsSync(dir)) return;
    for (const d of fs.readdirSync(dir)) {
      const p = path.join(dir, d, "paper.json");
      if (!fs.existsSync(p)) continue;
      const raw = fs.readFileSync(p, "utf8");
      const parsed = ImportFile.safeParse(JSON.parse(raw));
      expect(parsed.success, `${d}: ${JSON.stringify(parsed.success ? "" : parsed.error.issues.slice(0, 2))}`).toBe(true);
      const t = path.join(dir, d, "text.json");
      if (fs.existsSync(t)) {
        // sample words from the local text and make sure none appear in the importable file
        const text = JSON.parse(fs.readFileSync(t, "utf8")) as Record<string, string>;
        const vocab = JSON.stringify(SUBJECTS).toLowerCase(); // subject/topic names legitimately appear in the file
        const samples = Object.values(text)
          .map((s) => s.split(/\s+/).filter((w) => /^[A-Za-z]{9,}$/.test(w) && !vocab.includes(w.toLowerCase()))[0])
          .filter(Boolean)
          .slice(0, 30);
        for (const w of samples) expect(raw.includes(w), `${d} leaks "${w}"`).toBe(false);
      }
    }
  });
});
