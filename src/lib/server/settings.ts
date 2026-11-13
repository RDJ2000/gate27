import type { Db } from "mongodb";
import { SUBJECTS, effectiveIn2027, overrideKey, type SyllabusOverrides } from "@/core/syllabus";

const SETTINGS_ID = "app";

export async function loadOverrides(db: Db): Promise<SyllabusOverrides> {
  const doc = await db.collection("settings").findOne({ _id: SETTINGS_ID as never });
  return (doc?.syllabusOverrides as SyllabusOverrides | undefined) ?? {};
}

export class SettingsError extends Error {}

/**
 * Mark a topic in or out of the 2027 syllabus. Out-of-syllabus topics are excluded from drills.
 * Storing a value equal to the built-in default clears the override. Existing questions are updated to match.
 */
export async function setTopicInSyllabus(db: Db, subject: string, topic: string, in2027: boolean): Promise<{ questionsUpdated: number }> {
  const def = SUBJECTS.find((s) => s.name === subject)?.topics.find((t) => t.name === topic);
  if (!def) throw new SettingsError(`Unknown topic ${subject} / ${topic}`);
  const key = overrideKey(subject, topic);
  if (in2027 === def.in2027) {
    await db.collection("settings").updateOne({ _id: SETTINGS_ID as never }, { $unset: { [`syllabusOverrides.${key}`]: "" } }, { upsert: true });
  } else {
    await db.collection("settings").updateOne({ _id: SETTINGS_ID as never }, { $set: { [`syllabusOverrides.${key}`]: in2027 } }, { upsert: true });
  }
  const res = await db.collection("questions").updateMany({ subject, topic }, { $set: { inSyllabus2027: in2027 } });
  return { questionsUpdated: res.modifiedCount };
}

export interface SyllabusView {
  subjects: { name: string; topics: { name: string; in2027: boolean; defaultIn2027: boolean; questions: number }[] }[];
}

export async function syllabusView(db: Db): Promise<SyllabusView> {
  const overrides = await loadOverrides(db);
  const counts = await db
    .collection("questions")
    .aggregate<{ _id: { s: string; t: string | null }; n: number }>([{ $match: { subject: { $ne: null } } }, { $group: { _id: { s: "$subject", t: "$topic" }, n: { $sum: 1 } } }])
    .toArray();
  const byKey = new Map(counts.map((c) => [`${c._id.s}|${c._id.t ?? ""}`, c.n]));
  return {
    subjects: SUBJECTS.map((s) => ({
      name: s.name,
      topics: s.topics.map((t) => ({
        name: t.name,
        in2027: effectiveIn2027(s.name, t.name, overrides),
        defaultIn2027: t.in2027,
        questions: byKey.get(`${s.name}|${t.name}`) ?? 0,
      })),
    })),
  };
}
