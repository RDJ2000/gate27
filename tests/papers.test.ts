import { describe, expect, it } from "vitest";
import { OFFICIAL_PAPERS, defaultsFor, guessPaperId, paperMeta, parseQuestionRef } from "@/core/papers";
import { filterTagOptions, inSyllabus2027, isValidTag, tagOptions, topicsOf } from "@/core/syllabus";
import { suggestQuestions, type PageText, type TextItem } from "@/core/suggest";

describe("paper list", () => {
  it("has the 15 official papers with the right formats", () => {
    expect(OFFICIAL_PAPERS).toHaveLength(15);
    expect(paperMeta("2017-set1")).toMatchObject({ title: "GATE 2017 Set 1", format: "ga-cs", set: "Set 1" });
    expect(paperMeta("2020").format).toBe("ga-cs");
    expect(paperMeta("2021-set2").format).toBe("q65");
    expect(paperMeta("2024-cs2")).toMatchObject({ format: "q65", set: "CS-2" });
  });
});

describe("guessPaperId", () => {
  it.each([
    ["GATE2017_Set1.pdf", "2017-set1"],
    ["GATE 2017 Set 2.pdf", "2017-set2"],
    ["CS_2018.pdf", "2018"],
    ["gate-2021-set-2-cs.pdf", "2021-set2"],
    ["GATE2024CS1.pdf", "2024-cs1"],
    ["CS2-2025.pdf", "2025-cs2"],
    ["2026_CS-1.pdf", "2026-cs1"],
    ["2023.pdf", "2023"],
  ])("%s -> %s", (f, id) => expect(guessPaperId(f)).toBe(id));
  it("returns null when ambiguous or unknown", () => {
    expect(guessPaperId("2017.pdf")).toBeNull();
    expect(guessPaperId("notes.pdf")).toBeNull();
    expect(guessPaperId("1999_paper.pdf")).toBeNull();
  });
});

describe("defaultsFor", () => {
  it("Q1-Q65 layout totals 100 marks (15 GA + 85 CS)", () => {
    let ga = 0, cs = 0;
    for (let n = 1; n <= 65; n++) {
      const d = defaultsFor("q65", n);
      (d.section === "GA" ? (ga += d.marks) : (cs += d.marks));
    }
    expect([ga, cs]).toEqual([15, 85]);
    expect(defaultsFor("q65", 5)).toEqual({ section: "GA", marks: 1, label: undefined });
    expect(defaultsFor("q65", 6).marks).toBe(2);
    expect(defaultsFor("q65", 11)).toMatchObject({ section: "CS", marks: 1 });
    expect(defaultsFor("q65", 35).marks).toBe(1);
    expect(defaultsFor("q65", 36).marks).toBe(2);
  });
  it("GA/CS layout totals 100 and carries labels", () => {
    let total = 0;
    for (let n = 1; n <= 65; n++) total += defaultsFor("ga-cs", n).marks;
    expect(total).toBe(100);
    expect(defaultsFor("ga-cs", 4).label).toBe("GA 4");
    expect(defaultsFor("ga-cs", 11)).toMatchObject({ label: "CS 1", marks: 1 });
    expect(defaultsFor("ga-cs", 35)).toMatchObject({ label: "CS 25", marks: 1 });
    expect(defaultsFor("ga-cs", 36)).toMatchObject({ label: "CS 26", marks: 2 });
    expect(() => defaultsFor("q65", 66)).toThrow();
  });
});

describe("parseQuestionRef", () => {
  it("accepts GA/CS labels and plain numbers", () => {
    expect(parseQuestionRef("GA 4")).toBe(4);
    expect(parseQuestionRef("cs12")).toBe(22);
    expect(parseQuestionRef("Q.7")).toBe(7);
    expect(parseQuestionRef("65")).toBe(65);
    expect(parseQuestionRef("66")).toBeNull();
    expect(parseQuestionRef("GA 11")).toBeNull();
    expect(parseQuestionRef("CS 56")).toBeNull();
    expect(parseQuestionRef("x")).toBeNull();
  });
});

describe("syllabus", () => {
  it("applies the 2027 changes", () => {
    for (const t of ["UDP", "ARP", "DHCP", "ICMP", "SMTP", "FTP", "Email", "Flooding"]) expect(inSyllabus2027("Networks", t)).toBe(false);
    expect(inSyllabus2027("Computer organization", "Magnetic disk")).toBe(false);
    expect(inSyllabus2027("Digital logic", "K-maps")).toBe(true);
    expect(topicsOf("Digital logic").map((t) => t.name)).toEqual(expect.arrayContaining(["K-maps", "Tabular method"]));
    expect(inSyllabus2027("Networks", "TCP")).toBe(true);
  });
  it("validates tags", () => {
    expect(isValidTag("Networks", "TCP")).toBe(true);
    expect(isValidTag("Networks", "Pointers")).toBe(false);
    expect(isValidTag("Nope", null)).toBe(false);
    expect(isValidTag(null, null)).toBe(true);
    expect(isValidTag(null, "TCP")).toBe(false);
  });
  it("tag picker filters by all words", () => {
    expect(filterTagOptions("net tcp")[0]).toMatchObject({ subject: "Networks", topic: "TCP" });
    expect(filterTagOptions("zzz")).toEqual([]);
    expect(filterTagOptions("").length).toBe(tagOptions().length);
    expect(filterTagOptions("os dead")[0]?.topic ?? "Deadlock").toBeTruthy();
  });
});

function pageOf(page: number, labels: [string, number][]): PageText {
  const items: TextItem[] = labels.map(([str, y]) => ({ str, x: 0.06, y, w: 0.05, h: 0.012 }));
  items.push({ str: "body text", x: 0.2, y: 0.5, w: 0.3, h: 0.012 });
  items.push({ str: "header", x: 0.4, y: 0.02, w: 0.2, h: 0.012 });
  return { page, items };
}

describe("suggestQuestions", () => {
  it("builds regions between labels and across page breaks (Q1-Q65 format)", () => {
    const pages = [pageOf(1, [["Q.1", 0.1], ["Q.2", 0.4], ["Q.3", 0.8]]), pageOf(2, [["Q.4", 0.3]])];
    const s = suggestQuestions(pages, "q65");
    expect(s.map((x) => x.number)).toEqual([1, 2, 3, 4]);
    expect(s[0].regions).toHaveLength(1);
    expect(s[0].regions[0].y).toBeCloseTo(0.096, 3);
    expect(s[0].regions[0].y + s[0].regions[0].h).toBeCloseTo(0.386, 3);
    // Q.3 starts on page 1 and continues on page 2 until Q.4
    expect(s[2].regions.map((r) => r.page)).toEqual([1, 2]);
    expect(s[2].regions[1].y).toBeCloseTo(0.055, 3);
    expect(s[2].regions[1].y + s[2].regions[1].h).toBeCloseTo(0.286, 3);
    // last question runs to the bottom margin
    expect(s[3].regions[0].y + s[3].regions[0].h).toBeCloseTo(0.915, 3);
  });
  it("skips an empty tail region when the next label is at the top of the next page", () => {
    const s = suggestQuestions([pageOf(1, [["Q.1", 0.1]]), pageOf(2, [["Q.2", 0.056]])], "q65");
    expect(s[0].regions).toHaveLength(1);
    expect(s[0].regions[0].page).toBe(1);
  });
  it("maps GA 1-10 then CS 1-55 numbering to 1..65", () => {
    const ga = Array.from({ length: 10 }, (_, i) => [`Q.${i + 1}`, 0.08 + i * 0.08] as [string, number]);
    const cs = Array.from({ length: 3 }, (_, i) => [`Q.${i + 1}`, 0.1 + i * 0.2] as [string, number]);
    const s = suggestQuestions([pageOf(1, ga), pageOf(2, cs)], "ga-cs");
    expect(s.map((x) => x.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  });
  it("ignores labels away from the left margin and duplicates", () => {
    const p = pageOf(1, [["Q.1", 0.1]]);
    p.items.push({ str: "Q.9 appears in text", x: 0.5, y: 0.3, w: 0.2, h: 0.01 });
    p.items.push({ str: "Q.1", x: 0.06, y: 0.7, w: 0.05, h: 0.01 });
    const s = suggestQuestions([p], "q65");
    expect(s.map((x) => x.number)).toEqual([1]);
  });
  it("returns nothing when no labels exist", () => {
    expect(suggestQuestions([pageOf(1, [])], "q65")).toEqual([]);
  });
});

describe("suggestQuestions on real-world headings", () => {
  it("ignores section headings like 'Q.1 – Q.5 Carry ONE mark Each' (single run and split runs) and the page footer", () => {
    const p: PageText = {
      page: 1,
      items: [
        { str: "Q.1 – Q.5 Carry ONE mark Each", x: 0.121, y: 0.115, w: 0.4, h: 0.012 },
        { str: "Q.6", x: 0.13, y: 0.14, w: 0.04, h: 0.012 },
        { str: "–", x: 0.2, y: 0.14, w: 0.01, h: 0.012 },
        { str: "Q.10 Carry TWO marks Each", x: 0.22, y: 0.14, w: 0.3, h: 0.012 },
        { str: "Q.1", x: 0.13, y: 0.2, w: 0.04, h: 0.012 },
        { str: "text", x: 0.2, y: 0.2, w: 0.1, h: 0.012 },
        { str: "Q.2", x: 0.13, y: 0.5, w: 0.04, h: 0.012 },
        { str: "Page 1 of 36", x: 0.45, y: 0.925, w: 0.1, h: 0.012 },
      ],
    };
    const s = suggestQuestions([p], "q65");
    expect(s.map((x) => x.number)).toEqual([1, 2]);
    expect(s[1].regions[0].y + s[1].regions[0].h).toBeLessThanOrEqual(0.915 + 1e-9);
  });
});
