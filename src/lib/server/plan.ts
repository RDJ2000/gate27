import { ObjectId, type Db } from "mongodb";
import { generatePlan, paperLabel, type SittingSpec } from "@/core/plan/generate";
import { PlanError, moveContent, planHealth, rollForward, skipDay, slotsFromPlan, tick, unskipDay, type LapsedItem, type PlanHealth, type Slot, type Target } from "@/core/plan/roll";
import { pickDrill } from "@/core/drillPicker";
import { MS_PER_MIN } from "@/core/timer";
import { getPaper } from "./papers";
import {
  SittingError,
  loadCandidates,
  prepareDrill,
  prepareFull,
  toView,
  type QSnap,
  type SittingDoc,
  type SittingView,
} from "./sittings";

const META_ID = "plan";

interface Meta {
  lapsed: LapsedItem[];
  lastRoll?: string;
}

// ---------- storage ----------

async function loadMeta(db: Db): Promise<Meta> {
  const doc = await db.collection("settings").findOne({ _id: META_ID as never });
  return { lapsed: (doc?.lapsed as LapsedItem[]) ?? [], lastRoll: doc?.lastRoll as string | undefined };
}

/** Seeds the 85-day plan on first use (idempotent) and returns every slot in date order. */
export async function loadSlots(db: Db): Promise<Slot[]> {
  const col = db.collection("planDays");
  if ((await col.estimatedDocumentCount()) === 0) {
    const seed = slotsFromPlan(generatePlan());
    await col.bulkWrite(seed.map((s) => ({ updateOne: { filter: { _id: s.day as never }, update: { $setOnInsert: { ...s } }, upsert: true } })) as never, { ordered: false });
  }
  const docs = await col.find().sort({ _id: 1 }).toArray();
  return docs.map((d) => {
    const { _id, ...rest } = d as unknown as Slot & { _id: number };
    return { ...rest, day: _id } as Slot;
  });
}

async function saveSlots(db: Db, before: Slot[], after: Slot[]): Promise<void> {
  const prev = new Map(before.map((s) => [s.day, JSON.stringify(s)]));
  const ops = after
    .filter((s) => prev.get(s.day) !== JSON.stringify(s))
    .map((s) => {
      const { day, ...rest } = s;
      return { replaceOne: { filter: { _id: day as never }, replacement: rest as never, upsert: true } };
    });
  if (ops.length) await db.collection("planDays").bulkWrite(ops as never, { ordered: false });
}

// ---------- analytics used by the plan ----------

const DEFAULT_WEAK = ["Operating system", "Algorithms", "Theory of computation", "Computer organization", "Databases", "Networks", "Compilers", "Digital logic", "Programming and DS", "Discrete maths", "Engineering maths", "Aptitude"];

/**
 * Weakest subjects, from every submitted sitting (the baseline first among them): marks lost per mark offered.
 * Subjects with fewer than 3 questions seen are ignored. Falls back to a default order before any result exists.
 */
export async function weakestSubjects(db: Db, k = 2): Promise<string[]> {
  const sittings = await db
    .collection<SittingDoc>("sittings")
    .find({ status: "submitted", result: { $exists: true } }, { projection: { qsnap: 1, "result.perQuestion": 1 } })
    .sort({ submittedAt: -1 })
    .limit(300)
    .toArray();
  const lost = new Map<string, { lost: number; offered: number; n: number }>();
  for (const s of sittings) {
    const subj = new Map(s.qsnap.map((q) => [q.qid, q]));
    for (const [qid, status, awarded] of s.result!.perQuestion) {
      const q = subj.get(qid);
      if (!q?.subject || status === "unkeyed" || status === "bonus") continue;
      const e = lost.get(q.subject) ?? { lost: 0, offered: 0, n: 0 };
      e.offered += q.marks;
      e.lost += q.marks - awarded; // a wrong MCQ loses its marks plus the penalty
      e.n++;
      lost.set(q.subject, e);
    }
  }
  const ranked = [...lost.entries()].filter(([, v]) => v.n >= 3).map(([name, v]) => ({ name, rate: v.lost / v.offered })).sort((a, b) => b.rate - a.rate).map((x) => x.name);
  const out = [...ranked];
  for (const d of DEFAULT_WEAK) if (out.length < k && !out.includes(d)) out.push(d);
  return out.slice(0, k);
}

/** Question ids answered wrong or skipped, most recent sitting first. `paperId` limits to one paper's own sittings. */
export async function mistakeQids(db: Db, paperId?: string): Promise<string[]> {
  const sittings = await db
    .collection<SittingDoc>("sittings")
    .find({ status: "submitted", result: { $exists: true }, ...(paperId ? { paperId } : {}) }, { projection: { "result.perQuestion": 1, paperId: 1 } })
    .sort({ submittedAt: -1 })
    .limit(paperId ? 3 : 100)
    .toArray();
  const out: string[] = [];
  const seen = new Set<string>();
  for (const s of sittings) {
    for (const [qid, status] of s.result!.perQuestion) {
      if ((status === "wrong" || status === "skipped") && !seen.has(qid)) {
        seen.add(qid);
        out.push(qid);
      }
    }
  }
  return out;
}

export interface PaperReadiness {
  title: string;
  questions: number;
  marked: number;
  keyed: number;
  ok: boolean;
}

/** Marked/keyed counts for the papers a plan day needs (full papers and re-solves). */
export async function paperReadiness(db: Db, paperIds: string[]): Promise<Record<string, PaperReadiness>> {
  const out: Record<string, PaperReadiness> = {};
  for (const id of [...new Set(paperIds)]) {
    const paper = await getPaper(db, id);
    if (!paper) continue;
    const rows = await db.collection("questions").find({ paperId: id }, { projection: { regions: 1, key: 1 } }).toArray();
    const marked = rows.filter((r) => Array.isArray(r.regions) && r.regions.length > 0).length;
    const keyed = rows.filter((r) => r.key).length;
    const both = rows.filter((r) => Array.isArray(r.regions) && r.regions.length > 0 && r.key).length;
    out[id] = { title: paper.title, questions: rows.length, marked, keyed, ok: both === 65 };
  }
  return out;
}

// ---------- sync, operations ----------

export interface PlanState {
  today: string;
  slots: Slot[];
  health: PlanHealth;
  /** Items dropped for lack of room (all time). */
  lapsed: LapsedItem[];
  /** Resolved "weakest subjects" used for catch-up days and weakest-subject sprints. */
  weakest: string[];
  papers: Record<string, PaperReadiness>;
  rolledNow: { moved: number; lapsed: number };
}

/** Mark sittings that were submitted as done in the plan. */
async function completeFromSittings(db: Db, slots: Slot[]): Promise<Slot[]> {
  const ids = slots.flatMap((s) => s.content?.sittings.filter((k) => k.sittingId && !k.done).map((k) => k.sittingId!) ?? []);
  if (!ids.length) return slots;
  const done = new Set(
    (await db.collection("sittings").find({ _id: { $in: ids.filter((i) => /^[0-9a-f]{24}$/i.test(i)).map((i) => new ObjectId(i)) as never[] }, status: "submitted" }, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id)),
  );
  let out = slots;
  for (const s of slots) {
    for (const k of s.content?.sittings ?? []) if (k.sittingId && !k.done && done.has(k.sittingId)) out = tick(out, s.day, { kind: "sitting", slot: k.slot }, true);
  }
  return out;
}

/** Load the plan, credit finished sittings, roll missed days forward, save, and report. Safe to call on every page load. */
export async function syncPlan(db: Db, today: string): Promise<PlanState> {
  const original = await loadSlots(db);
  const credited = await completeFromSittings(db, original);
  const rolled = rollForward(credited, today);
  await saveSlots(db, original, rolled.slots);
  let meta = await loadMeta(db);
  if (rolled.summary.lapsed.length) {
    meta = { ...meta, lapsed: [...meta.lapsed, ...rolled.summary.lapsed] };
    await db.collection("settings").updateOne({ _id: META_ID as never }, { $set: { lapsed: meta.lapsed, lastRoll: today } }, { upsert: true });
  }
  const upcoming = rolled.slots.filter((s) => s.content && s.date >= today && s.status !== "done" && s.status !== "skipped");
  const needed = upcoming.flatMap((s) => s.content!.sittings.filter((k) => k.kind === "fullPaper" || k.kind === "resolve").map((k) => k.paperId!).filter(Boolean));
  return {
    today,
    slots: rolled.slots,
    health: planHealth(rolled.slots, today),
    lapsed: meta.lapsed,
    weakest: await weakestSubjects(db, 2),
    papers: await paperReadiness(db, needed),
    rolledNow: { moved: rolled.summary.moved, lapsed: rolled.summary.lapsed.length },
  };
}

async function mutate(db: Db, fn: (slots: Slot[]) => Slot[]): Promise<void> {
  const before = await loadSlots(db);
  const after = fn(before);
  await saveSlots(db, before, after);
}

export const planTick = (db: Db, day: number, target: Target, done: boolean) => mutate(db, (s) => tick(s, day, target, done));
export const planSkip = (db: Db, day: number) => mutate(db, (s) => skipDay(s, day));
export const planUnskip = (db: Db, day: number) => mutate(db, (s) => unskipDay(s, day));
export const planMove = (db: Db, from: number, to: number, today: string, force = false) => mutate(db, (s) => moveContent(s, from, to, today, force));
export { PlanError };

// ---------- starting a plan sitting ----------

async function prepareResolve(db: Db, spec: SittingSpec, linkedPaperIds: string[], today: string, planDayId: number, seed: string | number | undefined, now: number): Promise<SittingDoc> {
  const n = spec.n;
  const [own, others] = await Promise.all([spec.paperId ? mistakeQids(db, spec.paperId) : Promise.resolve([]), mistakeQids(db)]);
  const wanted: string[] = [];
  for (const id of [...own, ...others]) if (!wanted.includes(id) && linkedPaperIds.some((p) => id.startsWith(`${p}:`))) wanted.push(id);
  let qids = wanted.slice(0, n);
  const notes: string[] = [];
  if (qids.length < n) {
    const weak = await weakestSubjects(db, 1);
    const cands = (await loadCandidates(db, linkedPaperIds)).filter((c) => !qids.includes(c.qid));
    const extra = pickDrill(cands, { n: n - qids.length, subject: weak[0], today, linkedPaperIds, seed });
    qids = [...qids, ...extra.qids];
    notes.push(`Only ${wanted.length} wrong or skipped question(s) on record; topped up with ${extra.qids.length} from ${weak[0]}.`);
    notes.push(...extra.notes);
  }
  if (!qids.length) throw new SittingError("There are no mistakes to re-solve yet, and no linked papers to draw from.", 400, "empty-pool");
  const docs = await db.collection("questions").find({ _id: { $in: qids as never[] } }).toArray();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const qsnap: QSnap[] = qids
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((d) => ({
      qid: String(d!._id),
      paperId: String(d!.paperId),
      number: Number(d!.number),
      ...(d!.label ? { label: String(d!.label) } : {}),
      section: d!.section,
      marks: Number(d!.marks),
      type: d!.type,
      regions: d!.regions ?? [],
      key: d!.key ?? null,
      subject: d!.subject ?? null,
      topic: d!.topic ?? null,
    }));
  const res = await db.collection("sittings").insertOne({
    kind: "resolve" as const,
    title: spec.paperId ? `Re-solve ${paperLabel(spec.paperId)} mistakes` : "Re-solve mistakes",
    planDayId,
    status: "prepared" as const,
    createdAt: new Date(now),
    durationMs: spec.minutes * MS_PER_MIN,
    rev: 0,
    lastSeq: 0,
    qsnap,
    answers: {},
    notes,
  });
  return (await db.collection<SittingDoc>("sittings").findOne({ _id: res.insertedId }))!;
}

const KIND = { topicDrill: "drill", sprint: "sprint", weeklyTest: "weekly", subjectTest: "subject", mixedSprint: "mixed" } as const;

/**
 * Create (or resume) the sitting for one slot of a plan day. Full papers use the paper named in the plan; drills use
 * the day's syllabus topics; "weakest" is resolved from past results. Links the sitting to the plan.
 */
export async function startPlanSitting(
  db: Db,
  day: number,
  slotNo: 1 | 2,
  opts: { linkedPaperIds: string[]; today: string; seed?: string | number },
  now = Date.now(),
): Promise<SittingView> {
  const slots = await loadSlots(db);
  const slot = slots.find((s) => s.day === day);
  const spec = slot?.content?.sittings.find((k) => k.slot === slotNo);
  if (!slot || !slot.content || !spec) throw new SittingError("There is no such sitting on that day.", 404, "not-found");
  if (slot.status === "skipped") throw new SittingError("This day is skipped. Unskip it first.", 409, "skipped");

  // resume an unfinished sitting made earlier for this slot
  if (spec.sittingId && /^[0-9a-f]{24}$/i.test(spec.sittingId)) {
    const existing = await db.collection<SittingDoc>("sittings").findOne({ _id: new ObjectId(spec.sittingId) });
    if (existing && existing.status !== "submitted") return toView(existing, now);
  }

  let doc: SittingDoc;
  if (spec.kind === "fullPaper") {
    if (!spec.paperId) throw new SittingError("This plan day has no paper.", 400, "bad-spec");
    doc = await prepareFull(db, { mode: "full", paperId: spec.paperId, linkedPaperIds: opts.linkedPaperIds, minutes: spec.minutes, planDayId: day }, now);
  } else if (spec.kind === "resolve") {
    doc = await prepareResolve(db, spec, opts.linkedPaperIds, opts.today, day, opts.seed, now);
  } else {
    const weak = spec.weakest ? await weakestSubjects(db, spec.weakest) : [];
    doc = await prepareDrill(
      db,
      {
        mode: "drill",
        kind: KIND[spec.kind as keyof typeof KIND] ?? "drill",
        n: spec.n,
        minutes: spec.minutes,
        subject: weak.length === 1 ? weak[0] : (spec.subject ?? null),
        subjects: weak.length > 1 ? weak : undefined,
        topics: spec.mathsTopic ? [spec.mathsTopic] : spec.topics?.length ? spec.topics : undefined,
        linkedPaperIds: opts.linkedPaperIds,
        today: opts.today,
        title: spec.label.replace(/^(Drill|Sprint|Weekly test|Subject test|Mixed sprint): ?/, ""),
        planDayId: day,
      },
      opts.seed,
      now,
    );
  }
  const hex = doc._id.toHexString();
  await mutate(db, (all) => all.map((s) => (s.day === day && s.content ? { ...s, content: { ...s.content, sittings: s.content.sittings.map((k) => (k.slot === slotNo ? { ...k, sittingId: hex, done: false } : k)) } } : s)));
  return toView(doc, now);
}

