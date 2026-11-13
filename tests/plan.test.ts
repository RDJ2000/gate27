import { describe, expect, it } from "vitest";
import { PAPERS, PLAN_END, PLAN_START, generatePlan, todayIn } from "@/core/plan/generate";

const plan = generatePlan();
const byDate = Object.fromEntries(plan.map((d) => [d.date, d]));
const fullPapers = plan.flatMap((d) => d.sittings.filter((s) => s.kind === "fullPaper").map((s) => [d.date, s.paperId]));

describe("plan generation", () => {
  it("has 85 consecutive days from 13 Nov 2026 to 5 Feb 2027", () => {
    expect(plan).toHaveLength(85);
    expect(plan[0].date).toBe(PLAN_START);
    expect(plan[84].date).toBe(PLAN_END);
    plan.forEach((d, i) => expect(d.day).toBe(i + 1));
    expect(new Set(plan.map((d) => d.date)).size).toBe(85);
  });
  it("splits 49 / 14 / 19 / 3 across phases", () => {
    expect([1, 2, 3, 4].map((p) => plan.filter((d) => d.phase === p).length)).toEqual([49, 14, 19, 3]);
  });
  it("puts full papers on the required dates", () => {
    expect(Object.fromEntries(fullPapers)).toEqual({
      "2026-11-14": "2026-cs1", "2026-12-31": "2017-set1", "2027-01-03": "2017-set2", "2027-01-07": "2018",
      "2027-01-10": "2019", "2027-01-13": "2026-cs1", "2027-01-15": "2020", "2027-01-17": "2021-set1",
      "2027-01-19": "2021-set2", "2027-01-21": "2022", "2027-01-23": "2023", "2027-01-25": "2024-cs1",
      "2027-01-27": "2024-cs2", "2027-01-29": "2025-cs1", "2027-01-31": "2025-cs2", "2027-02-02": "2026-cs2",
    });
    expect(new Set(fullPapers.map((x) => x[1]))).toEqual(new Set(PAPERS));
  });
  it("marks every full-paper day fixed, and only those plus admit-card day", () => {
    for (const d of plan) {
      const hasFull = d.sittings.some((s) => s.kind === "fullPaper");
      expect(d.fixed).toBe(hasFull || d.date === "2027-02-05");
    }
  });
  it("makes sitting 1 a 30q/90m weekly test on each Phase 1 Sunday (except none else)", () => {
    const sundays = plan.filter((d) => d.phase === 1 && d.dow === "Sun");
    expect(sundays).toHaveLength(7);
    for (const d of sundays) {
      expect(d.sittings[0]).toMatchObject({ kind: "weeklyTest", n: 30, minutes: 90 });
      expect(d.sittings[1]).toMatchObject({ kind: "sprint", n: 10, minutes: 25 });
    }
    expect(plan.filter((d) => d.sittings.some((s) => s.kind === "weeklyTest"))).toHaveLength(7);
  });
  it("phase 1 normal days: 20q/55m drill plus 10q/25m sprint; Wednesday is aptitude", () => {
    const d = byDate["2026-11-16"];
    expect(d.sittings[0]).toMatchObject({ kind: "topicDrill", n: 20, minutes: 55 });
    expect(d.sittings[1]).toMatchObject({ kind: "sprint", n: 10, minutes: 25 });
    expect(byDate["2026-11-18"].sittings[1].subject).toBe("Aptitude");
    const apt = plan.filter((x) => x.phase === 1 && x.dow === "Wed");
    expect(apt).toHaveLength(7);
    apt.forEach((x) => expect(x.sittings[1].subject).toBe("Aptitude"));
  });
  it("rotates maths sprints discrete, linear algebra, probability, calculus", () => {
    const labels = plan
      .filter((x) => x.phase === 1 && x.sittings[1] && x.sittings[1].subject !== "Aptitude")
      .map((x) => x.sittings[1].label.replace("Sprint: ", ""));
    expect(labels.slice(0, 5)).toEqual(["Discrete maths", "Linear algebra", "Probability", "Calculus", "Discrete maths"]);
    expect(labels).toHaveLength(40);
  });
  it("has the weekly block subjects in the right weeks", () => {
    expect(byDate["2026-11-13"].study.subject).toBe("Programming and DS");
    expect(byDate["2026-11-20"].study.subject).toBe("Algorithms");
    expect(byDate["2026-11-27"].study.subject).toBe("Operating system");
    expect(byDate["2026-12-04"].study.subject).toBe("Databases");
    expect(byDate["2026-12-10"].study.subject).toBe("Digital logic");
    expect(byDate["2026-12-11"].study.subject).toBe("Computer organization");
    expect(byDate["2026-12-14"].study.subject).toBe("Theory of computation");
    expect(byDate["2026-12-21"].study.subject).toBe("Networks");
    expect(byDate["2026-12-25"].study.subject).toBe("Compilers");
    expect(byDate["2026-12-30"].study.weakest).toBe(1);
  });
  it("weekly test scope covers topics so far only", () => {
    expect(byDate["2026-11-15"].sittings[0].topics).toEqual(["Pointers", "Recursion", "Stacks", "Queues", "Linked lists"]);
    expect(byDate["2026-12-06"].sittings[0].topics).toContain("Transactions and concurrency");
  });
  it("phase 3: re-solve and weakest sprint after each paper", () => {
    for (const date of ["2027-01-16", "2027-01-18", "2027-02-01"]) {
      const d = byDate[date];
      expect(d.sittings[0]).toMatchObject({ kind: "resolve", n: 15, minutes: 40 });
      expect(d.sittings[1]).toMatchObject({ kind: "sprint", n: 12, minutes: 30, weakest: 1 });
    }
    expect(byDate["2027-01-16"].sittings[0].paperId).toBe("2020");
    expect(byDate["2027-02-01"].sittings[0].paperId).toBe("2025-cs2");
  });
  it("phase 2 and 4 specifics", () => {
    expect(byDate["2027-01-05"].sittings[0]).toMatchObject({ kind: "subjectTest", n: 30, minutes: 90 });
    expect(byDate["2027-01-04"].sittings[1]).toMatchObject({ kind: "resolve", paperId: "2017-set2" });
    expect(byDate["2027-01-14"].sittings[0].weakest).toBe(2);
    expect(byDate["2027-02-04"].sittings[0]).toMatchObject({ kind: "mixedSprint", n: 15, minutes: 35 });
    expect(byDate["2027-02-05"].sittings).toHaveLength(0);
    plan.forEach((d) => expect(d.sittings.length).toBeLessThanOrEqual(2));
  });
});

describe("todayIn", () => {
  it("uses the Asia/Kolkata calendar day, not UTC", () => {
    expect(todayIn("Asia/Kolkata", new Date("2026-11-13T20:00:00Z"))).toBe("2026-11-14");
    expect(todayIn("Asia/Kolkata", new Date("2026-11-13T18:00:00Z"))).toBe("2026-11-13");
  });
});

import { isValidTag } from "@/core/syllabus";

describe("plan topics are real syllabus topics", () => {
  it("every topic in every sitting spec exists under its subject", () => {
    for (const d of plan) {
      for (const s of d.sittings) {
        for (const tp of s.topics ?? []) expect(isValidTag(s.subject ?? null, tp), `${d.date} ${s.label}: ${s.subject} / ${tp}`).toBe(true);
      }
      for (const tp of d.study.topics ?? []) expect(isValidTag(d.study.subject ?? null, tp), `${d.date} study ${tp}`).toBe(true);
    }
  });
});
