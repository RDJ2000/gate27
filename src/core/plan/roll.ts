import type { PlanDay, SittingSpec } from "./generate";

/** A day's work. It lives in a date slot and can move between slots; its origin is remembered. */
export interface Content {
  origDay: number;
  origDate: string;
  block?: number;
  study: PlanDay["study"] & { done: boolean };
  sittings: (SittingSpec & { sittingId?: string; done: boolean })[];
  errorLogTask: { text: string; done: boolean };
}

export type SlotStatus =
  | "pending" // has content that is not finished
  | "done"
  | "skipped"
  | "missed" // a past slot whose content was rolled forward
  | "free"; // a future slot with nothing in it

export interface Slot {
  day: number; // slot number 1..85 (its date never changes)
  date: string;
  dow: string;
  phase: 1 | 2 | 3 | 4;
  /** Full-paper days and the admit-card day: never moved by roll-forward. */
  fixed: boolean;
  content: Content | null;
  status: SlotStatus;
}

export interface LapsedItem {
  origDay: number;
  origDate: string;
  title: string;
  reason: string;
}

export type Target = { kind: "study" } | { kind: "sitting"; slot: 1 | 2 } | { kind: "errorLog" };

export function slotsFromPlan(plan: PlanDay[]): Slot[] {
  return plan.map((d) => ({
    day: d.day,
    date: d.date,
    dow: d.dow,
    phase: d.phase,
    fixed: d.fixed,
    status: "pending" as const,
    content: {
      origDay: d.day,
      origDate: d.date,
      block: d.block,
      study: { ...d.study, done: false },
      sittings: d.sittings.map((s) => ({ ...s, done: false })),
      errorLogTask: { text: d.errorLogTask, done: false },
    },
  }));
}

export const contentComplete = (c: Content) => c.study.done && c.sittings.every((s) => s.done) && c.errorLogTask.done;

/** Recompute done/pending after a tick. Skipped, missed and free slots are left alone. */
export function refreshStatus(slot: Slot): Slot {
  if (!slot.content || (slot.status !== "pending" && slot.status !== "done")) return slot;
  return { ...slot, status: contentComplete(slot.content) ? "done" : "pending" };
}

export function tick(slots: Slot[], day: number, target: Target, done: boolean): Slot[] {
  return slots.map((s) => {
    if (s.day !== day || !s.content) return s;
    const c = s.content;
    const content: Content =
      target.kind === "study"
        ? { ...c, study: { ...c.study, done } }
        : target.kind === "errorLog"
          ? { ...c, errorLogTask: { ...c.errorLogTask, done } }
          : { ...c, sittings: c.sittings.map((x) => (x.slot === target.slot ? { ...x, done } : x)) };
    return refreshStatus({ ...s, content });
  });
}

/** Higher = more important to keep when there is not room for everything. Full papers are fixed and never dropped. */
export function priority(c: Content): number {
  if (c.sittings.some((s) => s.kind === "fullPaper")) return 9;
  if (c.sittings.some((s) => s.kind === "weeklyTest")) return 4;
  if (c.sittings.some((s) => s.kind === "resolve")) return 4;
  if (c.sittings.some((s) => s.kind === "subjectTest")) return 3;
  if (c.study.weakest && !c.study.subject) return 0; // catch-up and revision days go first
  return 1;
}

export interface RollSummary {
  /** Past flexible days that were not finished and have been moved. */
  moved: number;
  lapsed: LapsedItem[];
}

/**
 * Roll unfinished past work forward without touching fixed (full-paper) dates.
 * Within each phase, missed content goes first into the remaining flexible slots from `today`; later content shifts
 * back one slot at a time. If a phase runs out of slots, the lowest-priority items lapse (and are reported).
 * Does nothing when no flexible day has been missed.
 */
export function rollForward(slots: Slot[], today: string): { slots: Slot[]; summary: RollSummary; changed: boolean } {
  const out = slots.map((s) => ({ ...s }));
  const summary: RollSummary = { moved: 0, lapsed: [] };
  let changed = false;

  for (const phase of [1, 2, 3, 4] as const) {
    const flex = out.filter((s) => s.phase === phase && !s.fixed);
    const missed = flex.filter((s) => s.date < today && s.status === "pending" && s.content);
    if (!missed.length) continue;
    changed = true;

    const available = flex.filter((s) => s.date >= today && (s.status === "pending" || s.status === "free"));
    type Item = { content: Content; from: Slot; pos: number };
    const seq: Item[] = [...missed, ...available.filter((s) => s.content)].map((s, i) => ({ content: s.content!, from: s, pos: i }));

    let keep = seq;
    if (seq.length > available.length) {
      const drop = seq.length - available.length;
      const victims = new Set(
        [...seq]
          .filter((it) => priority(it.content) < 9)
          .sort((a, b) => priority(a.content) - priority(b.content) || b.pos - a.pos)
          .slice(0, drop),
      );
      for (const v of victims) summary.lapsed.push({ origDay: v.content.origDay, origDate: v.content.origDate, title: v.content.study.title, reason: "No free days left in this phase." });
      keep = seq.filter((it) => !victims.has(it));
    }

    for (const m of missed) {
      m.content = null;
      m.status = "missed";
      summary.moved++;
    }
    available.forEach((slot, i) => {
      const it = keep[i];
      slot.content = it ? it.content : null;
      slot.status = it ? "pending" : "free";
    });
  }
  return { slots: out, summary, changed };
}

export class PlanError extends Error {}

/**
 * Move a day's content to another slot (swapping if that slot has content).
 * Only today or later; moving a fixed (full-paper) day needs `force`.
 */
export function moveContent(slots: Slot[], from: number, to: number, today: string, force = false): Slot[] {
  const a = slots.find((s) => s.day === from);
  const b = slots.find((s) => s.day === to);
  if (!a || !b) throw new PlanError("Unknown day");
  if (from === to) return slots;
  if (!a.content) throw new PlanError("That day has nothing to move.");
  if (b.date < today || a.date < today) throw new PlanError("Days in the past cannot be moved. Skip them or let them roll forward.");
  if ((a.fixed || b.fixed) && !force) throw new PlanError("A full-paper day is fixed. Confirm to move it anyway.");
  if (a.status === "done" || a.status === "skipped" || b.status === "done" || b.status === "skipped") throw new PlanError("Finished or skipped days cannot be moved.");
  return slots.map((s) => {
    if (s.day === from) return b.content ? { ...s, content: b.content, status: "pending" as const } : { ...s, content: null, status: "free" as const };
    if (s.day === to) return { ...s, content: a.content, status: "pending" as const };
    return s;
  });
}

export const swapDays = moveContent;

export function skipDay(slots: Slot[], day: number): Slot[] {
  return slots.map((s) => (s.day === day && s.content && (s.status === "pending" || s.status === "done") ? { ...s, status: "skipped" as const } : s));
}
export function unskipDay(slots: Slot[], day: number): Slot[] {
  return slots.map((s) => (s.day === day && s.content && s.status === "skipped" ? refreshStatus({ ...s, status: "pending" as const }) : s));
}

export interface PlanHealth {
  /** Flexible days before today that were not finished (before rolling) plus fixed days that were not done. */
  behind: number;
  /** Contents sitting later than their original date, and the largest slip in days. */
  shifted: number;
  maxShiftDays: number;
  /** Full-paper days that passed without being done. */
  missedFixed: number[];
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export function planHealth(slots: Slot[], today: string): PlanHealth {
  const missedFixed = slots.filter((s) => s.fixed && s.date < today && s.status === "pending" && s.content).map((s) => s.day);
  const unrolled = slots.filter((s) => !s.fixed && s.date < today && s.status === "pending" && s.content).length;
  const shifts = slots.filter((s) => s.content && s.content.origDate < s.date).map((s) => dayDiff(s.content!.origDate, s.date));
  return { behind: unrolled + missedFixed.length, shifted: shifts.length, maxShiftDays: shifts.length ? Math.max(...shifts) : 0, missedFixed };
}
