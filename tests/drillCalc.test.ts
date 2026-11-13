import { describe, expect, it } from "vitest";
import { pickDrill, paperUnlocked, type Candidate } from "@/core/drillPicker";
import { CalcError, evaluate, formatResult } from "@/core/calc";

const cand = (paperId: string, number: number, subject: string | null, topic: string | null, over: Partial<Candidate> = {}): Candidate => ({
  qid: `${paperId}:${number}`,
  paperId,
  number,
  subject,
  topic,
  inSyllabus2027: true,
  servedCount: 0,
  lastServedAt: null,
  ...over,
});
const today = "2027-01-01";

describe("paperUnlocked", () => {
  it("keeps 2023-2026 papers locked until their dates pass", () => {
    expect(paperUnlocked("2022", "2026-11-13")).toBe(true);
    expect(paperUnlocked("2023", "2027-01-23")).toBe(false);
    expect(paperUnlocked("2023", "2027-01-24")).toBe(true);
    expect(paperUnlocked("2026-cs1", "2027-01-13")).toBe(false);
    expect(paperUnlocked("2026-cs1", "2027-01-14")).toBe(true);
    expect(paperUnlocked("custom-ab12", "2026-11-13")).toBe(true);
  });
});

describe("pickDrill", () => {
  const pool = [
    ...Array.from({ length: 10 }, (_, i) => cand("2019", i + 1, "Networks", "TCP")),
    ...Array.from({ length: 5 }, (_, i) => cand("2019", i + 20, "Networks", "DNS")),
    ...Array.from({ length: 5 }, (_, i) => cand("2023", i + 1, "Networks", "TCP")),
    ...Array.from({ length: 5 }, (_, i) => cand("2018", i + 1, "Operating system", "Deadlock")),
    cand("2018", 40, "Networks", "UDP", { inSyllabus2027: false }),
    cand("2020", 1, "Networks", "TCP"), // paper not linked
  ];
  const linked = ["2018", "2019", "2023"];

  it("uses only linked papers, excludes locked papers and out-of-syllabus topics", () => {
    const r = pickDrill(pool, { n: 100, subject: "Networks", today, linkedPaperIds: linked, seed: 1 });
    expect(r.qids).toHaveLength(15 + 1 - 1); // 10 TCP + 5 DNS from 2019; not 2023 (locked), not UDP, not unlinked 2020
    expect(r.qids.some((id) => id.startsWith("2023:"))).toBe(false);
    expect(r.qids.some((id) => id.startsWith("2020:"))).toBe(false);
    expect(r.qids).not.toContain("2018:40");
    expect(r.lockedExcluded).toEqual(["2023"]);
    expect(r.notes.join(" ")).toMatch(/2023/);
    expect(r.notes.join(" ")).toMatch(/Pool is low/);
  });
  it("includes locked papers only when asked, and says so", () => {
    const r = pickDrill(pool, { n: 100, subject: "Networks", today, linkedPaperIds: linked, includeLocked: true, seed: 1 });
    expect(r.qids.filter((id) => id.startsWith("2023:"))).toHaveLength(5);
    expect(r.notes.join(" ")).toMatch(/seen early/);
  });
  it("picks by topic and tops up from the subject when the topic runs short", () => {
    const r = pickDrill(pool, { n: 18, subject: "Networks", topics: ["DNS"], today, linkedPaperIds: linked, seed: 2 });
    expect(r.qids).toHaveLength(15);
    expect(r.fromTopics).toBe(5);
    expect(r.toppedUp).toBe(10);
    expect(r.qids.filter((id) => ["2019:20", "2019:21", "2019:22", "2019:23", "2019:24"].includes(id))).toHaveLength(5);
    expect(r.notes.join(" ")).toMatch(/topped up 10/);
  });
  it("prefers never-served, then least recently served", () => {
    const p = [
      cand("2019", 1, "Networks", "TCP", { servedCount: 3, lastServedAt: 300 }),
      cand("2019", 2, "Networks", "TCP", { servedCount: 1, lastServedAt: 100 }),
      cand("2019", 3, "Networks", "TCP", { servedCount: 0 }),
      cand("2019", 4, "Networks", "TCP", { servedCount: 2, lastServedAt: 200 }),
    ];
    const r = pickDrill(p, { n: 2, subject: "Networks", today, linkedPaperIds: ["2019"], seed: 3 });
    expect([...r.qids].sort()).toEqual(["2019:2", "2019:3"]);
    expect(r.repeats).toBe(1);
    expect(r.notes.join(" ")).toMatch(/repeat/);
  });
  it("is reproducible for a seed and different for another", () => {
    const a = pickDrill(pool, { n: 8, subject: "Networks", today, linkedPaperIds: linked, seed: "x" });
    const b = pickDrill(pool, { n: 8, subject: "Networks", today, linkedPaperIds: linked, seed: "x" });
    const c = pickDrill(pool, { n: 8, subject: "Networks", today, linkedPaperIds: linked, seed: "y" });
    expect(a.qids).toEqual(b.qids);
    expect(a.qids).not.toEqual(c.qids);
  });
  it("mixed drills draw across subjects and never repeat a question", () => {
    const r = pickDrill(pool, { n: 12, today, linkedPaperIds: linked, seed: 5 });
    expect(new Set(r.qids).size).toBe(r.qids.length);
    expect(r.qids).toHaveLength(12);
  });
  it("can include out-of-syllabus questions explicitly", () => {
    const r = pickDrill(pool, { n: 100, subject: "Networks", today, linkedPaperIds: linked, includeOutOfSyllabus: true, seed: 1 });
    expect(r.qids).toContain("2018:40");
  });
  it("returns nothing, with a note, when no paper is linked", () => {
    const r = pickDrill(pool, { n: 5, today, linkedPaperIds: [], seed: 1 });
    expect(r.qids).toEqual([]);
    expect(r.notes.join(" ")).toMatch(/Pool is low/);
  });
});

describe("calculator", () => {
  it("evaluates arithmetic with precedence and parentheses", () => {
    expect(evaluate("2+3*4")).toBe(14);
    expect(evaluate("(2+3)*4")).toBe(20);
    expect(evaluate("10/4")).toBe(2.5);
    expect(evaluate("2^3^2")).toBe(512);
    expect(evaluate("-2^2")).toBe(-4);
    expect(evaluate("2^-1")).toBe(0.5);
    expect(evaluate("50%")).toBe(0.5);
    expect(evaluate("2×3−1")).toBe(5);
  });
  it("supports functions and constants in degrees or radians", () => {
    expect(evaluate("sin(30)")).toBeCloseTo(0.5, 10);
    expect(evaluate("sin(pi/2)", false)).toBeCloseTo(1, 10);
    expect(evaluate("log(1000)")).toBeCloseTo(3, 10);
    expect(evaluate("ln(e)")).toBeCloseTo(1, 10);
    expect(evaluate("sqrt(16)+abs(-3)")).toBe(7);
    expect(evaluate("2pi")).toBeCloseTo(6.283185307, 8);
    expect(evaluate("atan(1)")).toBeCloseTo(45, 8);
  });
  it("rejects bad input instead of running it", () => {
    for (const bad of ["", "2+", "(1", "1/0", "foo(2)", "alert(1)", "2 $ 3", "1)", "sqrt(-1)"]) expect(() => evaluate(bad), bad).toThrow(CalcError);
  });
  it("formats results without float noise", () => {
    expect(formatResult(0.1 + 0.2)).toBe("0.3");
    expect(formatResult(1 / 3)).toBe("0.333333333333");
    expect(formatResult(1e15)).toBe("1.000000e+15");
    expect(formatResult(42)).toBe("42");
  });
});
