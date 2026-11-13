import type { Db } from "mongodb";
import { z } from "zod";
import { effectiveIn2027, isValidTag, type SyllabusOverrides } from "@/core/syllabus";
import { loadOverrides } from "./settings";
import { isValidRegion } from "@/core/regions";

export const RegionIn = z
  .object({ page: z.number().int().min(1).max(500), x: z.number(), y: z.number(), w: z.number(), h: z.number() })
  .refine((r) => isValidRegion(r), "invalid region");

export const QuestionIn = z
  .object({
    section: z.enum(["GA", "CS"]),
    marks: z.number().int().min(1).max(4),
    type: z.enum(["MCQ", "MSQ", "NAT"]),
    regions: z.array(RegionIn).min(1).max(6),
    label: z.string().max(12).optional(),
    subject: z.string().max(60).nullable().optional(),
    topic: z.string().max(80).nullable().optional(),
    notes: z.string().max(500).optional(),
    tagSource: z.enum(["auto", "manual"]).optional(),
  })
  .refine((q) => isValidTag(q.subject, q.topic), { message: "unknown subject/topic" });

export const QuestionBatchIn = z.array(QuestionIn.and(z.object({ number: z.number().int().min(1).max(200) }))).min(1).max(120);

export type QuestionInput = z.infer<typeof QuestionIn>;

export const questionId = (paperId: string, n: number) => `${paperId}:${n}`;

/** Upsert fields of a question without touching its answer key. */
export function upsertOp(paperId: string, number: number, q: QuestionInput, overrides: SyllabusOverrides = {}) {
  const set: Record<string, unknown> = {
    section: q.section,
    marks: q.marks,
    type: q.type,
    regions: q.regions,
    updatedAt: new Date(),
  };
  if (q.label !== undefined) set.label = q.label;
  if (q.notes !== undefined) set.notes = q.notes;
  if (q.subject !== undefined) set.subject = q.subject;
  if (q.topic !== undefined) set.topic = q.topic;
  if (q.tagSource !== undefined) set.tagSource = q.tagSource;
  if (q.subject !== undefined || q.topic !== undefined) set.inSyllabus2027 = effectiveIn2027(q.subject, q.topic, overrides);
  return {
    updateOne: {
      filter: { _id: questionId(paperId, number) as never },
      update: {
        $set: set,
        $setOnInsert: { paperId, number, key: null, createdAt: new Date(), ...(q.subject === undefined ? { subject: null, topic: null, inSyllabus2027: true } : {}) },
      },
      upsert: true,
    },
  };
}

export async function listQuestions(db: Db, paperId: string) {
  return db.collection("questions").find({ paperId }).sort({ number: 1 }).toArray();
}

export async function putQuestions(db: Db, paperId: string, items: { number: number; q: QuestionInput }[]) {
  if (!items.length) return 0;
  const overrides = await loadOverrides(db);
  const res = await db.collection("questions").bulkWrite(items.map((i) => upsertOp(paperId, i.number, i.q, overrides)) as never, { ordered: false });
  return res.upsertedCount + res.modifiedCount;
}

export async function deleteQuestion(db: Db, paperId: string, number: number) {
  return (await db.collection("questions").deleteOne({ _id: questionId(paperId, number) as never })).deletedCount;
}
