import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { MongoClient, type Db } from "mongodb";
import { ensureIndexes, LOGIN_WINDOW_SECONDS } from "@/lib/indexes";
import { MAX_FAILS_PER_KEY, clearFailures, clientKey, isLimited, recordFailure } from "@/lib/auth/rateLimit";

let mongod: MongoMemoryServer;
let client: MongoClient;
let db: Db;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  client = await new MongoClient(mongod.getUri()).connect();
  db = client.db("t");
  await ensureIndexes(db);
});
afterAll(async () => {
  await client?.close();
  await mongod?.stop();
});

describe("indexes", () => {
  it("creates the planned indexes and is idempotent", async () => {
    await ensureIndexes(db);
    const q = await db.collection("questions").indexes();
    expect(q.find((i) => i.name === "paper_number")).toMatchObject({ unique: true, key: { paperId: 1, number: 1 } });
    expect(q.find((i) => i.name === "subject_topic")).toBeTruthy();
    const s = await db.collection("sittings").indexes();
    expect(s.find((i) => i.name === "startedAt")).toBeTruthy();
    const l = await db.collection("loginAttempts").indexes();
    expect(l.find((i) => i.name === "ttl_at")?.expireAfterSeconds).toBe(LOGIN_WINDOW_SECONDS);
  });
  it("enforces unique paper+number", async () => {
    const c = db.collection("questions");
    await c.insertOne({ paperId: "p", number: 1 });
    await expect(c.insertOne({ paperId: "p", number: 1 })).rejects.toThrow(/duplicate/i);
  });
});

describe("login rate limit", () => {
  it("locks a key after the max failures, not before", async () => {
    const key = "k1";
    for (let i = 0; i < MAX_FAILS_PER_KEY - 1; i++) await recordFailure(db, key);
    expect(await isLimited(db, key)).toBe(false);
    await recordFailure(db, key);
    expect(await isLimited(db, key)).toBe(true);
    expect(await isLimited(db, "other")).toBe(false);
  });
  it("ignores attempts older than the window", async () => {
    const now = Date.now();
    for (let i = 0; i < 10; i++) await recordFailure(db, "old", now - (LOGIN_WINDOW_SECONDS + 5) * 1000);
    expect(await isLimited(db, "old", now)).toBe(false);
  });
  it("clears on success", async () => {
    await clearFailures(db, "k1");
    expect(await isLimited(db, "k1")).toBe(false);
  });
  it("clientKey hashes the first forwarded IP", () => {
    const a = clientKey(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }));
    const b = clientKey(new Headers({ "x-forwarded-for": "1.2.3.4" }));
    expect(a).toBe(b);
    expect(a).not.toContain("1.2.3.4");
  });
});
