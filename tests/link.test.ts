import { describe, expect, it } from "vitest";
import { linkState, matchFile } from "@/core/link";

const papers = [
  { _id: "2018", sha256: "a".repeat(64) },
  { _id: "2019", sha256: null },
  { _id: "2017-set1", sha256: null },
  { _id: "2017-set2", sha256: null },
];

describe("linkState", () => {
  it("is not-linked, linked or differs", () => {
    expect(linkState("x", null)).toBe("not-linked");
    expect(linkState(null, "x")).toBe("linked");
    expect(linkState("x", "x")).toBe("linked");
    expect(linkState("x", "y")).toBe("differs");
  });
});

describe("matchFile", () => {
  it("matches by stored hash first, even with a misleading filename", () => {
    expect(matchFile("a".repeat(64), "random.pdf", papers)).toMatchObject({ paperId: "2018", reason: "hash", mismatch: false });
    expect(matchFile("a".repeat(64), "GATE2019.pdf", papers)).toMatchObject({ paperId: "2018", reason: "hash" });
  });
  it("falls back to the filename on first link", () => {
    expect(matchFile("c".repeat(64), "GATE2019.pdf", papers)).toMatchObject({ paperId: "2019", reason: "filename", mismatch: false });
    expect(matchFile("c".repeat(64), "GATE_2017_Set2.pdf", papers)).toMatchObject({ paperId: "2017-set2" });
  });
  it("flags a mismatch when the paper already has a different hash", () => {
    expect(matchFile("c".repeat(64), "GATE2018.pdf", papers)).toMatchObject({ paperId: "2018", reason: "filename", mismatch: true });
  });
  it("returns none for unknown names and flags answer keys", () => {
    expect(matchFile("c".repeat(64), "notes.pdf", papers)).toMatchObject({ paperId: null, reason: "none" });
    expect(matchFile("c".repeat(64), "GATE2019_answer_key.pdf", papers).suspectKey).toBe(true);
    expect(matchFile("c".repeat(64), "GATE2019.pdf", papers).suspectKey).toBe(false);
  });
});
