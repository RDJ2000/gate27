import { describe, expect, it } from "vitest";
import { generatePlan } from "@/core/plan/generate";
import { PlanError, moveContent, planHealth, priority, rollForward, skipDay, slotsFromPlan, tick, unskipDay, type Slot } from "@/core/plan/roll";

const fresh = () => slotsFromPlan(generatePlan());
const slotOf = (s: Slot[], date: string) => s.find((x) => x.date === date)!;
const fullPaperDates = (s: Slot[]) => s.filter((x) => x.content?.sittings.some((k) => k.kind === "fullPaper")).map((x) => `${x.date}:${x.content!.sittings[0].paperId}`);
const baselineFull = fullPaperDates(fresh());

function doAll(slots: Slot[], day: number): Slot[] {
  let s = tick(slots, day, { kind: "study" }, true);
  const c = s.find((x) => x.day === day)!.content!;
  for (const k of c.sittings) s = tick(s, day, { kind: "sitting", slot: k.slot }, true);
  return tick(s, day, { kind: "errorLog" }, true);
}

describe("slots and ticking", () => {
  it("starts with 85 pending slots, one per day, content matching the generator", () => {
    const s = fresh();
    expect(s).toHaveLength(85);
    expect(s.every((x) => x.status === "pending" && x.content)).toBe(true);
    expect(s[0].content!.origDate).toBe(s[0].date);
  });
  it("a day is done only when study, every sitting and the error log are ticked", () => {
    let s = fresh();
    s = tick(s, 4, { kind: "study" }, true);
    expect(s[3].status).toBe("pending");
    s = doAll(s, 4);
    expect(s[3].status).toBe("done");
    s = tick(s, 4, { kind: "errorLog" }, false);
    expect(s[3].status).toBe("pending");
  });
  it("a no-sitting day (5 Feb) completes with study and error log", () => {
    let s = fresh();
    s = doAll(s, 85);
    expect(s[84].status).toBe("done");
  });
});

describe("rollForward", () => {
  it("does nothing when nothing was missed", () => {
    const s = fresh();
    const r = rollForward(s, "2026-11-16");
    // days 1-3 (13, 14, 15 Nov) are in the past and pending, so those roll; make them done first
    let done = s;
    for (const d of [1, 2, 3]) done = doAll(done, d);
    const r2 = rollForward(done, "2026-11-16");
    expect(r2.changed).toBe(false);
    expect(r2.slots).toEqual(done);
    expect(r.changed).toBe(true);
  });

  it("moves missed flexible days into the next free slots, in order, shifting later days one slot at a time", () => {
    // today is 17 Nov; days 1,3 (13 and 15 Nov) missed; day 2 is the fixed baseline
    let s = fresh();
    s = doAll(s, 2); // baseline taken
    s = doAll(s, 4); // 16 Nov done
    const before = s;
    const r = rollForward(s, "2026-11-17");
    expect(r.summary.moved).toBe(2);
    // Phase 1 has no spare days, so making room for 2 missed days drops the 2 least important ones (the catch-up day first)
    expect(r.summary.lapsed).toHaveLength(2);
    expect(r.summary.lapsed.map((l) => l.origDay)).toContain(48);
    // the first two flexible slots from today now hold the missed days (origins 13 Nov, 15 Nov)
    expect(slotOf(r.slots, "2026-11-17").content!.origDate).toBe("2026-11-13");
    expect(slotOf(r.slots, "2026-11-18").content!.origDate).toBe("2026-11-15");
    // what was due on 17 Nov slipped to 19 Nov, and so on
    expect(slotOf(r.slots, "2026-11-19").content!.origDate).toBe("2026-11-17");
    expect(slotOf(r.slots, "2026-11-13").status).toBe("missed");
    expect(slotOf(r.slots, "2026-11-13").content).toBeNull();
    // the fixed baseline did not move
    expect(slotOf(r.slots, "2026-11-14")).toEqual(slotOf(before, "2026-11-14"));
  });

  it("never moves a full-paper date, however far behind", () => {
    const r = rollForward(fresh(), "2027-01-02"); // two months behind, everything in Phase 1 missed
    expect(fullPaperDates(r.slots)).toEqual(baselineFull);
    for (const s of r.slots.filter((x) => x.fixed)) expect(s.content?.sittings[0]?.kind ?? "none").toBe(fresh().find((x) => x.day === s.day)!.content!.sittings[0]?.kind ?? "none");
  });

  it("keeps rolling inside the phase; content never crosses a phase boundary", () => {
    const r = rollForward(fresh(), "2026-12-20"); // 6 days before the end of Phase 1
    for (const s of r.slots) if (s.content && s.status === "pending") expect(s.phase === 1 || s.content.origDay > 49).toBe(true);
    for (const s of r.slots.filter((x) => x.phase === 1 && x.content)) expect(s.content!.origDay).toBeLessThanOrEqual(49);
  });

  it("lapses the lowest-priority days when a phase runs out of room, and says which", () => {
    // 25 Dec: five flexible Phase 1 slots remain (25-30 Dec minus none fixed) but far more days are missed
    const r = rollForward(fresh(), "2026-12-26");
    expect(r.summary.lapsed.length).toBeGreaterThan(20);
    // the catch-up day (30 Dec content, priority 0) is among the first to go
    expect(r.summary.lapsed.some((l) => l.origDate === "2026-12-30")).toBe(true);
    // weekly tests (priority 4) outlive plain drill days
    const keptWeekly = r.slots.filter((s) => s.status === "pending" && s.content?.sittings.some((k) => k.kind === "weeklyTest")).length;
    const lapsedWeekly = r.summary.lapsed.filter((l) => ["2026-11-15", "2026-11-22", "2026-11-29", "2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"].includes(l.origDate)).length;
    expect(keptWeekly).toBeGreaterThan(0);
    expect(keptWeekly + lapsedWeekly).toBe(7);
    // no slot is double-booked
    const origins = r.slots.filter((s) => s.content).map((s) => s.content!.origDay);
    expect(new Set(origins).size).toBe(origins.length);
  });

  it("is idempotent: rolling again the same day changes nothing", () => {
    const a = rollForward(fresh(), "2026-11-20");
    const b = rollForward(a.slots, "2026-11-20");
    expect(b.changed).toBe(false);
    expect(b.slots).toEqual(a.slots);
  });

  it("rolls again the next day, carrying today's unfinished work", () => {
    const a = rollForward(fresh(), "2026-11-20");
    const todayContent = slotOf(a.slots, "2026-11-20").content!;
    const b = rollForward(a.slots, "2026-11-21");
    expect(b.changed).toBe(true);
    // yesterday's slot is now missed, and its content sits in a later slot
    expect(slotOf(b.slots, "2026-11-20").status).toBe("missed");
    expect(b.slots.some((s) => s.content?.origDay === todayContent.origDay && s.date >= "2026-11-21")).toBe(true);
  });

  it("skipped and finished days are left where they are", () => {
    let s = fresh();
    s = doAll(s, 1);
    s = skipDay(s, 3);
    const r = rollForward(s, "2026-11-16");
    expect(slotOf(r.slots, "2026-11-13").status).toBe("done");
    expect(slotOf(r.slots, "2026-11-15").status).toBe("skipped");
    expect(slotOf(r.slots, "2026-11-15").content!.origDay).toBe(3);
  });

  it("a missed full-paper day stays put and is reported, not silently moved", () => {
    const s = fresh();
    const h = planHealth(s, "2026-11-16");
    expect(h.missedFixed).toEqual([2]);
    expect(rollForward(s, "2026-11-16").slots.find((x) => x.day === 2)!.content!.origDay).toBe(2);
  });
});

describe("planHealth", () => {
  it("counts days behind and how far content has slipped", () => {
    const s = fresh();
    expect(planHealth(s, "2026-11-13")).toMatchObject({ behind: 0, shifted: 0, maxShiftDays: 0 });
    expect(planHealth(s, "2026-11-17").behind).toBe(4); // 13, 14 (fixed), 15, 16
    const r = rollForward(s, "2026-11-17");
    const h = planHealth(r.slots, "2026-11-17");
    expect(h.shifted).toBeGreaterThan(0);
    expect(h.maxShiftDays).toBeGreaterThanOrEqual(3);
    expect(h.behind).toBe(1); // only the missed baseline remains outstanding
  });
});

describe("moveContent / swap / skip", () => {
  const TODAY = "2026-11-16";
  it("swaps two flexible days", () => {
    const s = fresh();
    const r = moveContent(s, 5, 6, TODAY);
    expect(slotOf(r, "2026-11-17").content!.origDay).toBe(6);
    expect(slotOf(r, "2026-11-18").content!.origDay).toBe(5);
  });
  it("moving into an empty slot leaves a free day behind", () => {
    let s = fresh();
    s = rollForward(s, "2026-11-16").slots; // creates free slots? ensure by lapsing nothing: just free one manually
    const t = s.map((x) => (x.day === 7 ? { ...x, content: null, status: "free" as const } : x));
    const r = moveContent(t, 6, 7, TODAY);
    expect(slotOf(r, "2026-11-19").content).not.toBeNull();
    expect(slotOf(r, "2026-11-18").status).toBe("free");
  });
  it("refuses to touch a full-paper day without confirmation, allows it with force", () => {
    const s = fresh();
    expect(() => moveContent(s, 5, 49, TODAY)).toThrow(PlanError); // 31 Dec is a full paper
    const r = moveContent(s, 5, 49, TODAY, true);
    expect(slotOf(r, "2026-12-31").content!.origDay).toBe(5);
    expect(slotOf(r, "2026-11-17").content!.sittings[0].kind).toBe("fullPaper");
  });
  it("refuses past days, finished days and empty days", () => {
    let s = fresh();
    expect(() => moveContent(s, 1, 6, TODAY)).toThrow(/past/);
    s = doAll(s, 6);
    expect(() => moveContent(s, 6, 7, "2026-11-14")).toThrow(/Finished/);
    const empty = s.map((x) => (x.day === 8 ? { ...x, content: null, status: "free" as const } : x));
    expect(() => moveContent(empty, 8, 9, "2026-11-14")).toThrow(/nothing to move/);
  });
  it("skip and unskip", () => {
    let s = fresh();
    s = skipDay(s, 6);
    expect(s[5].status).toBe("skipped");
    s = unskipDay(s, 6);
    expect(s[5].status).toBe("pending");
    s = doAll(s, 7);
    s = skipDay(s, 7);
    s = unskipDay(s, 7);
    expect(s[6].status).toBe("done"); // unskipping a fully ticked day brings it back as done
  });
});

describe("priority", () => {
  it("ranks catch-up lowest and full papers highest", () => {
    const s = fresh();
    expect(priority(slotOf(s, "2026-12-30").content!)).toBe(0);
    expect(priority(slotOf(s, "2026-11-16").content!)).toBe(1);
    expect(priority(slotOf(s, "2027-01-05").content!)).toBe(3);
    expect(priority(slotOf(s, "2026-11-15").content!)).toBe(4);
    expect(priority(slotOf(s, "2027-01-03").content!)).toBe(9);
  });
});
