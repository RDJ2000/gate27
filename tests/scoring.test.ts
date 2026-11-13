import { describe, expect, it } from "vitest";
import { isAttempted, parseNat, scoreQuestion, scoreSitting, type ScoredQuestion } from "@/core/scoring";
import { defaultsFor } from "@/core/papers";
import type { AnswerKey } from "@/core/keyparse";

const q = (over: Partial<ScoredQuestion> & { key: AnswerKey | null }): ScoredQuestion => ({ qid: "p:1", number: 1, section: "CS", marks: 1, type: "MCQ", ...over });

describe("MCQ", () => {
  const one = q({ key: { kind: "mcq", answer: "B" }, marks: 1 });
  const two = q({ key: { kind: "mcq", answer: "B" }, marks: 2 });
  it("awards full marks for the right option", () => {
    expect(scoreQuestion(one, "B")).toMatchObject({ status: "correct", awarded: 1 });
    expect(scoreQuestion(two, "b")).toMatchObject({ status: "correct", awarded: 2 });
  });
  it("deducts 1/3 for a wrong 1-mark and 2/3 for a wrong 2-mark answer", () => {
    expect(scoreQuestion(one, "A").awarded).toBeCloseTo(-1 / 3, 10);
    expect(scoreQuestion(two, "A").awarded).toBeCloseTo(-2 / 3, 10);
    expect(scoreQuestion(one, "A").status).toBe("wrong");
  });
  it("gives 0 for no answer", () => {
    for (const r of [null, undefined, "", "  ", []]) expect(scoreQuestion(one, r as never)).toMatchObject({ status: "skipped", awarded: 0 });
  });
  it("treats two selected options on an MCQ as wrong", () => {
    expect(scoreQuestion(one, ["A", "B"]).status).toBe("wrong");
  });
  it("accepts alternative answers", () => {
    const alt = q({ key: { kind: "mcq", answer: "A", alt: ["C"] } });
    expect(scoreQuestion(alt, "C").status).toBe("correct");
    expect(scoreQuestion(alt, "D").status).toBe("wrong");
  });
});

describe("MSQ", () => {
  const m = q({ type: "MSQ", marks: 2, key: { kind: "msq", answers: ["A", "C"] } });
  it("is all-or-nothing with no negative marking", () => {
    expect(scoreQuestion(m, ["C", "A"])).toMatchObject({ status: "correct", awarded: 2 });
    expect(scoreQuestion(m, ["A"])).toMatchObject({ status: "wrong", awarded: 0 });
    expect(scoreQuestion(m, ["A", "B", "C"])).toMatchObject({ status: "wrong", awarded: 0 });
    expect(scoreQuestion(m, ["B"])).toMatchObject({ status: "wrong", awarded: 0 });
    expect(scoreQuestion(m, [])).toMatchObject({ status: "skipped", awarded: 0 });
  });
  it("accepts alternative option sets", () => {
    const alt = q({ type: "MSQ", key: { kind: "msq", answers: ["A", "C", "D"], alt: [["C", "D"]] } });
    expect(scoreQuestion(alt, ["D", "C"]).status).toBe("correct");
    expect(scoreQuestion(alt, ["A", "C", "D"]).status).toBe("correct");
    expect(scoreQuestion(alt, ["A", "C"]).status).toBe("wrong");
  });
});

describe("NAT", () => {
  const n = q({ type: "NAT", marks: 2, key: { kind: "nat", min: 0.37, max: 0.38 } });
  it("is correct inside the range, endpoints included, with no negative marking", () => {
    expect(scoreQuestion(n, "0.37").status).toBe("correct");
    expect(scoreQuestion(n, "0.375").status).toBe("correct");
    expect(scoreQuestion(n, "0.38").status).toBe("correct");
    expect(scoreQuestion(n, "0.381")).toMatchObject({ status: "wrong", awarded: 0 });
    expect(scoreQuestion(n, "0.36")).toMatchObject({ status: "wrong", awarded: 0 });
  });
  it("handles single-value ranges, negatives, numbers and float noise", () => {
    const six = q({ type: "NAT", key: { kind: "nat", min: 6596, max: 6596 } });
    expect(scoreQuestion(six, "6596").status).toBe("correct");
    expect(scoreQuestion(six, 6596).status).toBe("correct");
    expect(scoreQuestion(six, "6596.0").status).toBe("correct");
    expect(scoreQuestion(q({ type: "NAT", key: { kind: "nat", min: -3, max: -2 } }), "-2.5").status).toBe("correct");
    expect(scoreQuestion(q({ type: "NAT", key: { kind: "nat", min: 0.3, max: 0.3 } }), String(0.1 + 0.2)).status).toBe("correct");
  });
  it("accepts alternative ranges and rejects unparseable text", () => {
    const alt = q({ type: "NAT", key: { kind: "nat", min: 2, max: 2, alt: [{ min: 4, max: 4 }] } });
    expect(scoreQuestion(alt, "4").status).toBe("correct");
    expect(scoreQuestion(alt, "3").status).toBe("wrong");
    expect(scoreQuestion(n, "abc")).toMatchObject({ status: "wrong", awarded: 0 });
    expect(scoreQuestion(n, "1e5").status).toBe("wrong");
    expect(scoreQuestion(n, "")).toMatchObject({ status: "skipped" });
  });
  it("parseNat is strict", () => {
    expect(parseNat("12.")).toBe(12);
    expect(parseNat(".5")).toBe(0.5);
    expect(parseNat("-0.5")).toBe(-0.5);
    expect(parseNat("1,5")).toBeNull();
    expect(parseNat("--1")).toBeNull();
    expect(parseNat(null)).toBeNull();
  });
});

describe("special keys", () => {
  it("MTA awards full marks to everyone, including skipped", () => {
    const m = q({ key: { kind: "mta" }, marks: 2 });
    expect(scoreQuestion(m, null)).toMatchObject({ status: "bonus", awarded: 2 });
    expect(scoreQuestion(m, "A")).toMatchObject({ status: "bonus", awarded: 2 });
  });
  it("an unkeyed question scores nothing and is reported", () => {
    expect(scoreQuestion(q({ key: null }), "A")).toMatchObject({ status: "unkeyed", awarded: 0 });
  });
  it("isAttempted", () => {
    expect(isAttempted("MCQ", "A")).toBe(true);
    expect(isAttempted("MSQ", [])).toBe(false);
    expect(isAttempted("NAT", "0")).toBe(true);
  });
});

function paper(format: "q65" | "ga-cs"): ScoredQuestion[] {
  return Array.from({ length: 65 }, (_, i) => {
    const d = defaultsFor(format, i + 1);
    return { qid: `p:${i + 1}`, number: i + 1, section: d.section, marks: d.marks, type: "MCQ" as const, key: { kind: "mcq" as const, answer: "A" } };
  });
}

describe("scoreSitting on full papers", () => {
  for (const format of ["q65", "ga-cs"] as const) {
    describe(format, () => {
      const qs = paper(format);
      const all = (resp: string | null) => Object.fromEntries(qs.map((x) => [x.qid, { response: resp, timeMs: 1000 }]));
      it("totals 100 marks (15 GA + 85 CS)", () => {
        const r = scoreSitting(qs, {});
        expect(r).toMatchObject({ max: 100, score: 0, skipped: 65, correct: 0, wrong: 0, negative: 0 });
        expect(r.ga.max).toBe(15);
        expect(r.cs.max).toBe(85);
      });
      it("all correct is 100", () => {
        const r = scoreSitting(qs, all("A"));
        expect(r.score).toBe(100);
        expect(r.ga.score).toBe(15);
        expect(r.cs.score).toBe(85);
        expect(r.correct).toBe(65);
        expect(r.perQuestion[0]).toEqual(["p:1", "correct", 1, 1000]);
      });
      it("all wrong loses exactly one third of the paper", () => {
        const r = scoreSitting(qs, all("B"));
        expect(r.score).toBeCloseTo(-100 / 3, 5);
        expect(r.negative).toBeCloseTo(100 / 3, 5);
        expect(r.wrong).toBe(65);
      });
      it("splits GA and CS and mixes outcomes", () => {
        const answers = { ...all(null), "p:1": { response: "A" }, "p:6": { response: "B" }, "p:11": { response: "A" }, "p:36": { response: "C" } };
        const r = scoreSitting(qs, answers);
        // Q1 +1 (GA), Q6 wrong 2-mark -2/3 (GA), Q11 +1 (CS), Q36 wrong 2-mark -2/3 (CS)
        expect(r.ga.score).toBeCloseTo(1 - 2 / 3, 5);
        expect(r.cs.score).toBeCloseTo(1 - 2 / 3, 5);
        expect(r.score).toBeCloseTo(2 - 4 / 3, 5);
        expect([r.correct, r.wrong, r.skipped]).toEqual([2, 2, 61]);
      });
    });
  }
  it("uses each paper's own marks per question from the key (older papers)", () => {
    const odd: ScoredQuestion[] = [
      { qid: "a:1", number: 1, section: "GA", marks: 1, type: "MCQ", key: { kind: "mcq", answer: "A" } },
      { qid: "a:2", number: 2, section: "CS", marks: 2, type: "NAT", key: { kind: "nat", min: 5, max: 6 } },
      { qid: "a:3", number: 3, section: "CS", marks: 2, type: "MSQ", key: { kind: "msq", answers: ["B"] } },
    ];
    const r = scoreSitting(odd, { "a:1": { response: "C" }, "a:2": { response: "5.5" }, "a:3": { response: ["B"] } });
    expect(r.max).toBe(5);
    expect(r.score).toBeCloseTo(-1 / 3 + 2 + 2, 6);
  });
  it("counts MTA and unkeyed separately", () => {
    const qs: ScoredQuestion[] = [
      { qid: "a:1", number: 1, section: "GA", marks: 1, type: "MCQ", key: { kind: "mta" } },
      { qid: "a:2", number: 2, section: "CS", marks: 1, type: "MCQ", key: null },
    ];
    const r = scoreSitting(qs, {});
    expect(r).toMatchObject({ score: 1, correct: 1, unkeyed: 1, max: 2 });
  });
});
