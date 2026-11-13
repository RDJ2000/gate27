import { describe, expect, it } from "vitest";
import { parseKeyCell, parseKeyItems, validateKey, type KeyItem } from "@/core/keyparse";
import { autoTag } from "@/core/autotag";
import { ImportFile } from "@/core/importFile";

describe("parseKeyCell", () => {
  it("parses MCQ, MSQ, NAT and MTA", () => {
    expect(parseKeyCell("MCQ", "B")).toEqual({ kind: "mcq", answer: "B" });
    expect(parseKeyCell("MSQ", "A;C")).toEqual({ kind: "msq", answers: ["A", "C"] });
    expect(parseKeyCell("MSQ", "D;A;C")).toEqual({ kind: "msq", answers: ["A", "C", "D"] });
    expect(parseKeyCell("NAT", "179 to 179")).toEqual({ kind: "nat", min: 179, max: 179 });
    expect(parseKeyCell("NAT", "0.370 to 0.380")).toEqual({ kind: "nat", min: 0.37, max: 0.38 });
    expect(parseKeyCell("NAT", "6596")).toEqual({ kind: "nat", min: 6596, max: 6596 });
    expect(parseKeyCell("MCQ", "MTA")).toEqual({ kind: "mta" });
  });
  it("parses alternatives (2023 style)", () => {
    expect(parseKeyCell("MCQ", "A;C")).toEqual({ kind: "mcq", answer: "A", alt: ["C"] });
    expect(parseKeyCell("MSQ", "A, C, D or C, D")).toEqual({ kind: "msq", answers: ["A", "C", "D"], alt: [["C", "D"]] });
    expect(parseKeyCell("NAT", "2 to 2 OR 4 to 4")).toEqual({ kind: "nat", min: 2, max: 2, alt: [{ min: 4, max: 4 }] });
  });
  it("rejects nonsense", () => {
    expect(parseKeyCell("MCQ", "E")).toBeNull();
    expect(parseKeyCell("NAT", "abc")).toBeNull();
    expect(parseKeyCell("MSQ", "")).toBeNull();
  });
});

const row = (page: number, y: number, cells: string[]): KeyItem[] => cells.map((s, i) => ({ str: s, x: 0.1 + i * 0.1, y, page }));

describe("parseKeyItems", () => {
  it("reads table rows, ignores headers, footers and legends", () => {
    const items = [
      ...row(1, 0.12, ["Q. No.", "Session", "Question Type", "Section", "Key/Range", "Mark"]),
      ...row(1, 0.15, ["1", "5", "MCQ", "GA", "A", "1"]),
      ...row(1, 0.168, ["2", "5", "MSQ", "CS-1", "A;C", "2"]),
      ...row(2, 0.2, ["3", "5", "NAT", "CS", "0.370", "to", "0.380", "2"]),
      ...row(2, 0.25, ["4", "5", "MCQ", "GA", "MTA", "1"]),
      ...row(2, 0.9, ["Page 2 of 2"]),
      ...row(2, 0.95, ["MTA = Marks to All"]),
    ];
    const { rows, issues } = parseKeyItems(items);
    expect(issues).toEqual([]);
    expect(rows.map((r) => [r.number, r.type, r.section, r.marks, r.key.kind])).toEqual([
      [1, "MCQ", "GA", 1, "mcq"],
      [2, "MSQ", "CS", 2, "msq"],
      [3, "NAT", "CS", 2, "nat"],
      [4, "MCQ", "GA", 1, "mta"],
    ]);
  });
  it("reports unreadable rows instead of guessing", () => {
    const { rows, issues } = parseKeyItems(row(1, 0.1, ["9", "1", "MCQ", "CS", "Z", "1"]));
    expect(rows).toEqual([]);
    expect(issues[0]).toMatch(/Q9/);
  });
});

describe("validateKey", () => {
  const full = Array.from({ length: 65 }, (_, i) => {
    const n = i + 1;
    return {
      number: n,
      type: "MCQ" as const,
      section: n <= 10 ? ("GA" as const) : ("CS" as const),
      marks: n <= 5 ? 1 : n <= 10 ? 2 : n <= 35 ? 1 : 2,
      key: { kind: "mcq" as const, answer: "A" },
      raw: "",
    };
  });
  it("accepts a complete key and flags problems", () => {
    expect(validateKey(full)).toEqual([]);
    expect(validateKey(full.slice(1)).join()).toMatch(/expected 65 rows/);
    expect(validateKey(full.map((r) => (r.number === 40 ? { ...r, marks: 1 } : r))).join()).toMatch(/add up to 99/);
  });
});

describe("autoTag", () => {
  it("tags GA as Aptitude and CS by keywords", () => {
    expect(autoTag("anything", "GA")).toMatchObject({ subject: "Aptitude" });
    expect(autoTag("Consider a TCP connection with congestion window and slow start; RTT is 40 ms", "CS")).toMatchObject({ subject: "Networks", topic: "TCP" });
    expect(autoTag("A system is in a safe state. Banker's algorithm detects deadlock among processes", "CS")).toMatchObject({ subject: "Operating system", topic: "Deadlock" });
    expect(autoTag("Which of the following normal forms: BCNF, functional dependencies, candidate key", "CS")).toMatchObject({ subject: "Databases", topic: "Normalization" });
    expect(autoTag("Let M be a DFA over {0,1}; minimal DFA states", "CS")).toMatchObject({ subject: "Theory of computation", topic: "Finite automata" });
  });
  it("returns null with no evidence", () => {
    expect(autoTag("lorem ipsum dolor", "CS")).toBeNull();
  });
});

describe("import file schema", () => {
  const q = { number: 1, section: "GA", marks: 1, type: "MCQ", regions: [{ page: 1, x: 0.05, y: 0.1, w: 0.9, h: 0.2 }], key: { kind: "mcq", answer: "A" }, subject: "Aptitude", topic: null };
  const f = { version: 1, paperId: "2024-cs1", format: "q65", filename: "x.pdf", sha256: "a".repeat(64), pageCount: 3, questions: [q] };
  it("accepts a valid file and rejects bad data", () => {
    expect(ImportFile.safeParse(f).success).toBe(true);
    expect(ImportFile.safeParse({ ...f, sha256: "zz" }).success).toBe(false);
    expect(ImportFile.safeParse({ ...f, questions: [{ ...q, key: { kind: "mcq", answer: "E" } }] }).success).toBe(false);
    expect(ImportFile.safeParse({ ...f, questions: [{ ...q, regions: [{ page: 1, x: 0, y: 0, w: 2, h: 1 }] }] }).success).toBe(false);
  });
  it("strips unknown fields such as question text", () => {
    const parsed = ImportFile.parse({ ...f, questions: [{ ...q, text: "SECRET QUESTION TEXT" }] });
    expect(JSON.stringify(parsed)).not.toContain("SECRET");
  });
});
