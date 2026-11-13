import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, type Db } from "mongodb";
import { ensureIndexes } from "@/lib/indexes";
import { keyToText, parseKeyCsv, parseRows, parseTagCsv } from "@/core/csv";
import { parseKeyCell } from "@/core/keyparse";
import { effectiveIn2027 } from "@/core/syllabus";
import { applyKeys, applyTags, BatchError, KeyBatchIn, TagBatchIn } from "@/lib/server/keys";
import { loadOverrides, setTopicInSyllabus, SettingsError, syllabusView } from "@/lib/server/settings";
import { listQuestions, putQuestions } from "@/lib/server/questions";
import { importPaper } from "@/lib/server/importer";
import { listPapers } from "@/lib/server/papers";

describe("parseRows", () => {
  it("handles commas, tabs, quotes and blank lines", () => {
    expect(parseRows('1,MCQ,A,1\n\n2,MSQ,"A, C",2\r\n')).toEqual([["1", "MCQ", "A", "1"], ["2", "MSQ", "A, C", "2"]]);
    expect(parseRows("1\tNAT\t2 to 4\t2")).toEqual([["1", "NAT", "2 to 4", "2"]]);
    expect(parseRows('"a ""quoted"" cell",b')).toEqual([['a "quoted" cell', "b"]]);
    expect(parseRows("﻿q,t\n1,MCQ")[0]).toEqual(["q", "t"]);
  });
});

describe("parseKeyCsv", () => {
  it("reads a headed file with reordered columns", () => {
    const r = parseKeyCsv("Type,Q.No,Key/Range,Mark,Section\nMCQ,1,B,1,GA\nNAT,40,0.37 to 0.38,2,CS-1\nMSQ,41,\"A, C\",2,CS");
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([
      { number: 1, type: "MCQ", key: { kind: "mcq", answer: "B" }, marks: 1, section: "GA" },
      { number: 40, type: "NAT", key: { kind: "nat", min: 0.37, max: 0.38 }, marks: 2, section: "CS" },
      { number: 41, type: "MSQ", key: { kind: "msq", answers: ["A", "C"] }, marks: 2, section: "CS" },
    ]);
  });
  it("reads a headerless file, GA/CS references and MTA", () => {
    const r = parseKeyCsv("GA 2,MCQ,MTA,1\nCS 1,MCQ,A;C,1\nQ.12,NAT,6596,2");
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => [x.number, x.key.kind])).toEqual([[2, "mta"], [11, "mcq"], [12, "nat"]]);
    expect(r.rows[1].key).toEqual({ kind: "mcq", answer: "A", alt: ["C"] });
  });
  it("reports each bad line and still returns good ones", () => {
    const r = parseKeyCsv("1,MCQ,A,1\n2,XYZ,A,1\n3,MCQ,Z,1\nfoo,MCQ,A,1\n4,MCQ,A,9\n1,MCQ,B,1");
    expect(r.rows).toHaveLength(1);
    expect(r.errors).toHaveLength(5);
    expect(r.errors.join("\n")).toMatch(/type must be/);
    expect(r.errors.join("\n")).toMatch(/cannot read the answer/);
    expect(r.errors.join("\n")).toMatch(/not a question number/);
    expect(r.errors.join("\n")).toMatch(/marks must be/);
    expect(r.errors.join("\n")).toMatch(/appears twice/);
  });
  it("round-trips keys through text", () => {
    for (const [type, cell] of [["MCQ", "B"], ["MCQ", "A;C"], ["MSQ", "A;C"], ["MSQ", "A;C;D or C;D"], ["NAT", "2 to 4"], ["NAT", "2 to 2 or 4 to 4"], ["MCQ", "MTA"]] as const) {
      const k = parseKeyCell(type, cell)!;
      expect(parseKeyCell(type, keyToText(k))).toEqual(k);
    }
  });
});

describe("parseTagCsv", () => {
  it("matches subjects and topics case-insensitively", () => {
    const r = parseTagCsv("number,subject,topic\n11,networks,tcp\nCS 2,Operating System,\n3,Aptitude,");
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([
      { number: 11, subject: "Networks", topic: "TCP" },
      { number: 12, subject: "Operating system", topic: null },
      { number: 3, subject: "Aptitude", topic: null },
    ]);
  });
  it("rejects unknown subjects and topics from another subject", () => {
    const r = parseTagCsv("1,Maths,\n2,Networks,Pointers\n3,Networks,TCP");
    expect(r.rows).toHaveLength(1);
    expect(r.errors).toHaveLength(2);
  });
});

describe("effectiveIn2027", () => {
  it("uses overrides over defaults", () => {
    expect(effectiveIn2027("Networks", "UDP")).toBe(false);
    expect(effectiveIn2027("Networks", "UDP", { "Networks|UDP": true })).toBe(true);
    expect(effectiveIn2027("Networks", "TCP", { "Networks|TCP": false })).toBe(false);
    expect(effectiveIn2027(null, null)).toBe(true);
  });
});

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const region = { page: 1, x: 0.05, y: 0.1, w: 0.9, h: 0.2 };
const q = { section: "CS" as const, marks: 1, type: "MCQ" as const, regions: [region] };

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await new MongoClient(mongod.getUri()).connect();
  db = client.db("s4");
  await ensureIndexes(db);
});
afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

describe("applyKeys", () => {
  it("sets keys on marked questions without touching regions or tags", async () => {
    await putQuestions(db, "2019", [{ number: 12, q: { ...q, subject: "Networks", topic: "TCP", tagSource: "manual" } }]);
    const r = await applyKeys(db, "2019", [{ number: 12, key: { kind: "mcq", answer: "C" } }]);
    expect(r).toEqual({ saved: 1, created: 0 });
    const [d] = await listQuestions(db, "2019");
    expect(d).toMatchObject({ key: { kind: "mcq", answer: "C" }, subject: "Networks", topic: "TCP", marks: 1, type: "MCQ" });
    expect(d.regions).toHaveLength(1);
  });
  it("creates placeholder questions (no regions) with layout defaults when keys come first", async () => {
    const r = await applyKeys(db, "2019", [{ number: 3, key: { kind: "mcq", answer: "A" } }, { number: 40, key: { kind: "nat", min: 1, max: 2 } }, { number: 41, key: { kind: "msq", answers: ["A", "B"] } }]);
    expect(r.created).toBe(3);
    const docs = await listQuestions(db, "2019");
    const d3 = docs.find((x) => x.number === 3)!;
    const d40 = docs.find((x) => x.number === 40)!;
    expect(d3).toMatchObject({ section: "GA", marks: 1, label: "GA 3", regions: [], subject: null });
    expect(d40).toMatchObject({ section: "CS", marks: 2, type: "NAT", label: "CS 30" });
    expect(docs.find((x) => x.number === 41)!.type).toBe("MSQ");
    const p = (await listPapers(db)).find((x) => x._id === "2019")!;
    expect(p.markedCount).toBe(1); // placeholders do not count as marked
    expect(p.keyedCount).toBe(4);
  });
  it("an explicit type, marks and section override the defaults; MTA keeps the type", async () => {
    await applyKeys(db, "2019", [{ number: 40, key: { kind: "mta" } }, { number: 12, key: { kind: "mcq", answer: "B" }, type: "MSQ", marks: 2, section: "CS" }]);
    const docs = await listQuestions(db, "2019");
    expect(docs.find((x) => x.number === 40)).toMatchObject({ type: "NAT", key: { kind: "mta" } });
    expect(docs.find((x) => x.number === 12)).toMatchObject({ type: "MSQ", marks: 2 });
  });
  it("the mark tool saving later does not erase a key set before marking", async () => {
    await putQuestions(db, "2019", [{ number: 3, q: { section: "GA", marks: 1, type: "MCQ", regions: [region] } }]);
    expect((await listQuestions(db, "2019")).find((x) => x.number === 3)).toMatchObject({ key: { kind: "mcq", answer: "A" }, regions: [region] });
  });
  it("validates numbers and papers", async () => {
    await expect(applyKeys(db, "2019", [{ number: 66, key: { kind: "mta" } }])).rejects.toThrow(/1\.\.65/);
    await expect(applyKeys(db, "nope", [{ number: 1, key: { kind: "mta" } }])).rejects.toBeInstanceOf(BatchError);
    expect(KeyBatchIn.safeParse([{ number: 1, key: { kind: "mcq", answer: "E" } }]).success).toBe(false);
    expect(KeyBatchIn.safeParse([]).success).toBe(false);
  });
});

describe("applyTags", () => {
  it("tags existing questions as manual and reports missing ones", async () => {
    const r = await applyTags(db, "2019", [{ number: 12, subject: "Operating system", topic: "Deadlock" }, { number: 60, subject: "Networks", topic: "UDP" }]);
    expect(r).toEqual({ updated: 1, notFound: [60] });
    expect((await listQuestions(db, "2019")).find((x) => x.number === 12)).toMatchObject({ subject: "Operating system", topic: "Deadlock", tagSource: "manual", inSyllabus2027: true });
  });
  it("sets the 2027 flag from the syllabus (UDP is out)", async () => {
    await applyTags(db, "2019", [{ number: 3, subject: "Networks", topic: "UDP" }]);
    expect((await listQuestions(db, "2019")).find((x) => x.number === 3)!.inSyllabus2027).toBe(false);
  });
  it("rejects invalid pairs", () => {
    expect(TagBatchIn.safeParse([{ number: 1, subject: "Networks", topic: "Pointers" }]).success).toBe(false);
    expect(TagBatchIn.safeParse([{ number: 1, subject: "Networks", topic: "TCP" }]).success).toBe(true);
  });
});

describe("syllabus overrides", () => {
  it("toggling a topic updates existing questions and later saves/imports", async () => {
    await applyTags(db, "2019", [{ number: 12, subject: "Networks", topic: "TCP" }]);
    const r = await setTopicInSyllabus(db, "Networks", "TCP", false);
    expect(r.questionsUpdated).toBe(1);
    expect((await listQuestions(db, "2019")).find((x) => x.number === 12)!.inSyllabus2027).toBe(false);
    expect(await loadOverrides(db)).toEqual({ "Networks|TCP": false });

    // a later save through the mark tool respects the override
    await putQuestions(db, "2019", [{ number: 13, q: { ...q, subject: "Networks", topic: "TCP" } }]);
    expect((await listQuestions(db, "2019")).find((x) => x.number === 13)!.inSyllabus2027).toBe(false);

    // and so does an import
    await importPaper(db, { version: 1, paperId: "2020", format: "ga-cs", filename: "x.pdf", sha256: "c".repeat(64), pageCount: 3, questions: [{ number: 11, section: "CS", marks: 1, type: "MCQ", regions: [region], key: null, subject: "Networks", topic: "TCP" }] });
    expect((await listQuestions(db, "2020"))[0].inSyllabus2027).toBe(false);
  });
  it("can re-include a removed topic (UDP) and clears the override when back at the default", async () => {
    await setTopicInSyllabus(db, "Networks", "UDP", true);
    expect((await loadOverrides(db))["Networks|UDP"]).toBe(true);
    expect((await listQuestions(db, "2019")).find((x) => x.number === 3)!.inSyllabus2027).toBe(true);
    await setTopicInSyllabus(db, "Networks", "UDP", false); // back to the default
    expect((await loadOverrides(db))["Networks|UDP"]).toBeUndefined();
    await setTopicInSyllabus(db, "Networks", "TCP", true);
    expect(await loadOverrides(db)).toEqual({});
  });
  it("rejects unknown topics and shows counts in the view", async () => {
    await expect(setTopicInSyllabus(db, "Networks", "Nope", false)).rejects.toBeInstanceOf(SettingsError);
    const v = await syllabusView(db);
    const udp = v.subjects.find((s) => s.name === "Networks")!.topics.find((t) => t.name === "UDP")!;
    expect(udp).toMatchObject({ in2027: false, defaultIn2027: false, questions: 1 });
    expect(v.subjects).toHaveLength(12);
  });
});

import { needsReview } from "@/core/tagReview";

describe("needsReview", () => {
  it("queues untagged, topic-less and low-confidence auto tags, never hand-set ones", () => {
    expect(needsReview({ subject: null, topic: null })).toBe(true);
    expect(needsReview({ subject: "Networks", topic: null, tagSource: "auto", tagConfidence: 0.9 })).toBe(true);
    expect(needsReview({ subject: "Aptitude", topic: null, tagSource: "auto", tagConfidence: 0.95 })).toBe(false);
    expect(needsReview({ subject: "Networks", topic: "TCP", tagSource: "auto", tagConfidence: 0.59 })).toBe(true);
    expect(needsReview({ subject: "Networks", topic: "TCP", tagSource: "auto", tagConfidence: 0.8 })).toBe(false);
    expect(needsReview({ subject: "Networks", topic: "TCP", tagSource: "manual", tagConfidence: 0.1 })).toBe(false);
    expect(needsReview({ subject: null, topic: null, tagSource: "manual" })).toBe(false);
  });
});
