import { describe, expect, it } from "vitest";
import { SLOW_MS, causeBreakdown, daysBetween, isCause, lostBySubject, reviewStats, scoreTrend, topicAccuracy, type SittingLite } from "@/core/analytics";

const sit = (over: Partial<SittingLite> & Pick<SittingLite, "perQuestion" | "questions">): SittingLite => ({
  id: "s",
  kind: "drill",
  title: "t",
  submittedAt: 1,
  score: 0,
  max: 0,
  ga: { score: 0, max: 0 },
  cs: { score: 0, max: 0 },
  ...over,
});
const qs = [
  { qid: "a:1", subject: "Networks", topic: "TCP", marks: 1 },
  { qid: "a:2", subject: "Networks", topic: "TCP", marks: 2 },
  { qid: "a:3", subject: "Operating system", topic: "Deadlock", marks: 2 },
  { qid: "a:4", subject: "Networks", topic: "DNS", marks: 1 },
  { qid: "a:5", subject: null, topic: null, marks: 1 },
  { qid: "a:6", subject: "Algorithms", topic: "Sorting", marks: 1 },
];

describe("scoreTrend", () => {
  it("keeps only full papers, in time order", () => {
    const t = scoreTrend([
      sit({ id: "b", kind: "full", submittedAt: 20, score: 55, max: 100, perQuestion: [], questions: [] }),
      sit({ id: "x", kind: "drill", submittedAt: 15, score: 9, max: 10, perQuestion: [], questions: [] }),
      sit({ id: "a", kind: "full", submittedAt: 10, score: 40.5, max: 100, perQuestion: [], questions: [] }),
    ]);
    expect(t.map((p) => [p.id, p.score])).toEqual([["a", 40.5], ["b", 55]]);
  });
});

describe("lostBySubject", () => {
  const s = sit({
    perQuestion: [["a:1", "wrong", -1 / 3, 1000], ["a:2", "wrong", -2 / 3, 1000], ["a:3", "skipped", 0, 0], ["a:4", "correct", 1, 500], ["a:5", "wrong", -1 / 3, 10], ["a:6", "bonus", 1, 0]],
    questions: qs,
  });
  it("counts marks plus the negative penalty for wrong answers and marks for skipped ones", () => {
    const r = lostBySubject([s]);
    const net = r.find((x) => x.subject === "Networks")!;
    expect(net).toMatchObject({ offered: 4, wrong: 2, skipped: 0 });
    expect(net.lost).toBeCloseTo(1 + 1 / 3 + 2 + 2 / 3, 2); // Q1 and Q2 wrong: 3 marks + 1 penalty
    expect(net.negative).toBeCloseTo(1, 2);
    expect(r.find((x) => x.subject === "Operating system")).toMatchObject({ lost: 2, skipped: 1, negative: 0 });
  });
  it("sorts worst first and ignores untagged, bonus and unkeyed questions", () => {
    const r = lostBySubject([s]);
    expect(r.map((x) => x.subject)).toEqual(["Networks", "Operating system"]);
    expect(lostBySubject([sit({ perQuestion: [["a:1", "unkeyed", 0, 0]], questions: qs })])).toEqual([]);
  });
  it("adds up across sittings", () => {
    const one = sit({ perQuestion: [["a:3", "skipped", 0, 0]], questions: qs });
    expect(lostBySubject([one, one])[0]).toMatchObject({ subject: "Operating system", lost: 4, offered: 4 });
  });
});

describe("topicAccuracy", () => {
  const s = sit({ perQuestion: [["a:1", "correct", 1, 1], ["a:2", "wrong", -0.6, 1], ["a:3", "skipped", 0, 0], ["a:4", "correct", 1, 1], ["a:5", "correct", 1, 1]], questions: qs });
  it("is correct over attempted, ignoring skipped and untagged", () => {
    const r = topicAccuracy([s]);
    expect(r).toEqual([
      { subject: "Networks", topic: "TCP", attempted: 2, correct: 1, accuracy: 0.5 },
      { subject: "Networks", topic: "DNS", attempted: 1, correct: 1, accuracy: 1 },
    ]);
  });
  it("can require a minimum number of attempts", () => {
    expect(topicAccuracy([s], 2).map((x) => x.topic)).toEqual(["TCP"]);
  });
});

describe("reviewStats", () => {
  it("reports unattempted, averages and questions over 4 minutes", () => {
    const r = reviewStats([["a", "correct", 1, 60_000], ["b", "wrong", -0.3, SLOW_MS + 1000], ["c", "skipped", 0, 0], ["d", "wrong", -0.3, SLOW_MS], ["e", "skipped", 0, 5000]]);
    expect(r.attempted).toBe(3);
    expect(r.skipped).toBe(2);
    expect(r.slow).toEqual([{ qid: "b", ms: SLOW_MS + 1000 }]); // exactly 4 minutes is not over
    expect(r.longest).toEqual({ qid: "b", ms: SLOW_MS + 1000 });
    expect(r.avgAttemptedMs).toBe(Math.round((60_000 + SLOW_MS + 1000 + SLOW_MS) / 3));
    expect(r.totalMs).toBe(60_000 + SLOW_MS + 1000 + SLOW_MS + 5000);
  });
  it("handles an empty sitting", () => {
    expect(reviewStats([])).toMatchObject({ attempted: 0, skipped: 0, avgAttemptedMs: 0, slow: [], longest: null });
  });
});

describe("causes and dates", () => {
  it("breaks causes down in a fixed order, including zeros", () => {
    const r = causeBreakdown([{ cause: "calc" }, { cause: "calc" }, { cause: "guess" }]);
    expect(r.map((x) => x.cause)).toEqual(["concept", "calc", "misread", "time", "guess"]);
    expect(r.map((x) => x.count)).toEqual([0, 2, 0, 0, 1]);
    expect(isCause("calc")).toBe(true);
    expect(isCause("lazy")).toBe(false);
  });
  it("counts days to the exam", () => {
    expect(daysBetween("2026-11-13", "2027-02-06")).toBe(85);
    expect(daysBetween("2027-02-05", "2027-02-06")).toBe(1);
  });
});
