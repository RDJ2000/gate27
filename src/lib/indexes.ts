import type { Db } from "mongodb";

export const LOGIN_WINDOW_SECONDS = 15 * 60;

/** Idempotent. Called once per serverless instance and by `npm run db:init`. */
export async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("questions").createIndex({ paperId: 1, number: 1 }, { unique: true, name: "paper_number" }),
    db.collection("questions").createIndex({ subject: 1, topic: 1 }, { name: "subject_topic" }),
    db.collection("planDays").createIndex({ date: 1 }, { name: "date" }),
    db.collection("sittings").createIndex({ startedAt: -1 }, { name: "startedAt" }),
    db.collection("sittings").createIndex({ status: 1, deadlineAt: 1 }, { name: "status_deadline" }),
    db.collection("errorLog").createIndex({ questionId: 1 }, { name: "question" }),
    db.collection("errorLog").createIndex({ createdAt: -1 }, { name: "createdAt" }),
    db.collection("loginAttempts").createIndex({ at: 1 }, { expireAfterSeconds: LOGIN_WINDOW_SECONDS, name: "ttl_at" }),
    db.collection("loginAttempts").createIndex({ key: 1, at: -1 }, { name: "key_at" }),
  ]);
}
