import { createHash } from "node:crypto";
import type { Db } from "mongodb";
import { LOGIN_WINDOW_SECONDS } from "../indexes";

export const MAX_FAILS_PER_KEY = 5;
export const MAX_FAILS_GLOBAL = 30;

export function clientKey(headers: Headers): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

function since(now: number) {
  return new Date(now - LOGIN_WINDOW_SECONDS * 1000);
}

export async function isLimited(db: Db, key: string, now = Date.now()): Promise<boolean> {
  const col = db.collection("loginAttempts");
  const [mine, all] = await Promise.all([
    col.countDocuments({ key, at: { $gte: since(now) } }, { limit: MAX_FAILS_PER_KEY }),
    col.countDocuments({ at: { $gte: since(now) } }, { limit: MAX_FAILS_GLOBAL }),
  ]);
  return mine >= MAX_FAILS_PER_KEY || all >= MAX_FAILS_GLOBAL;
}

export async function recordFailure(db: Db, key: string, now = Date.now()): Promise<void> {
  await db.collection("loginAttempts").insertOne({ key, at: new Date(now) });
}

export async function clearFailures(db: Db, key: string): Promise<void> {
  await db.collection("loginAttempts").deleteMany({ key });
}
