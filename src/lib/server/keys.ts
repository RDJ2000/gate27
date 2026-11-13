import type { Db } from "mongodb";
import { z } from "zod";
import { KeySchema } from "@/core/importFile";
import { defaultsFor } from "@/core/papers";
import { effectiveIn2027, isValidTag } from "@/core/syllabus";
import { getPaper } from "./papers";
import { loadOverrides } from "./settings";

export const KeyBatchIn = z
  .array(
    z.object({
      number: z.number().int().min(1).max(200),
      key: KeySchema,
      type: z.enum(["MCQ", "MSQ", "NAT"]).optional(),
      marks: z.number().int().min(1).max(4).optional(),
      section: z.enum(["GA", "CS"]).optional(),
    }),
  )
  .min(1)
  .max(200);
export type KeyBatch = z.infer<typeof KeyBatchIn>;

export const TagBatchIn = z
  .array(z.object({ number: z.number().int().min(1).max(200), subject: z.string().max(60).nullable(), topic: z.string().max(80).nullable() }).refine((t) => isValidTag(t.subject, t.topic), "unknown subject/topic"))
  .min(1)
  .max(200);
export type TagBatch = z.infer<typeof TagBatchIn>;

export class BatchError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

const typeOfKey = (k: KeyBatch[number]["key"]) => (k.kind === "msq" ? "MSQ" : k.kind === "nat" ? "NAT" : "MCQ");

/**
 * Set answer keys. Creates a placeholder question (no regions yet) when the question has not been marked, so keys can be
 * entered before or after marking. Never touches regions or tags.
 */
export async function applyKeys(db: Db, paperId: string, rows: KeyBatch): Promise<{ saved: number; created: number }> {
  const paper = await getPaper(db, paperId);
  if (!paper) throw new BatchError("Unknown paper", 404);
  const max = paper.kind === "official" ? 65 : 200;
  const bad = rows.find((r) => r.number > max);
  if (bad) throw new BatchError(`Question numbers must be 1..${max} (got ${bad.number})`);
  const existing = new Set((await db.collection("questions").find({ paperId }, { projection: { number: 1 } }).toArray()).map((d) => d.number as number));
  const now = new Date();
  const ops = rows.map((r) => {
    const def = paper.kind === "official" && r.number <= 65 ? defaultsFor(paper.format, r.number) : { section: "CS" as const, marks: 1 as const };
    const set: Record<string, unknown> = { key: r.key, updatedAt: now };
    if (r.type) set.type = r.type;
    else if (r.key.kind !== "mta" && !existing.has(r.number)) set.type = typeOfKey(r.key);
    if (r.marks) set.marks = r.marks;
    if (r.section) set.section = r.section;
    const onInsert: Record<string, unknown> = { paperId, number: r.number, regions: [], subject: null, topic: null, inSyllabus2027: true, createdAt: now };
    if (set.type === undefined) onInsert.type = typeOfKey(r.key);
    if (set.marks === undefined) onInsert.marks = def.marks;
    if (set.section === undefined) onInsert.section = def.section;
    if (paper.kind === "official" && def.label) onInsert.label = def.label;
    return { updateOne: { filter: { _id: `${paperId}:${r.number}` as never }, update: { $set: set, $setOnInsert: onInsert }, upsert: true } };
  });
  await db.collection("questions").bulkWrite(ops as never, { ordered: false });
  return { saved: rows.length, created: rows.filter((r) => !existing.has(r.number)).length };
}

/** Set tags by question number. Tags set here count as hand-set (`tagSource: manual`) and are never overwritten by imports. */
export async function applyTags(db: Db, paperId: string, rows: TagBatch): Promise<{ updated: number; notFound: number[] }> {
  const paper = await getPaper(db, paperId);
  if (!paper) throw new BatchError("Unknown paper", 404);
  const existing = new Set((await db.collection("questions").find({ paperId }, { projection: { number: 1 } }).toArray()).map((d) => d.number as number));
  const overrides = await loadOverrides(db);
  const found = rows.filter((r) => existing.has(r.number));
  const notFound = rows.filter((r) => !existing.has(r.number)).map((r) => r.number);
  if (found.length) {
    await db.collection("questions").bulkWrite(
      found.map((r) => ({
        updateOne: {
          filter: { _id: `${paperId}:${r.number}` as never },
          update: { $set: { subject: r.subject, topic: r.topic, inSyllabus2027: effectiveIn2027(r.subject, r.topic, overrides), tagSource: "manual", updatedAt: new Date() } },
        },
      })) as never,
      { ordered: false },
    );
  }
  return { updated: found.length, notFound };
}
