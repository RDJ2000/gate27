import { MongoClient, type Db } from "mongodb";
import { env, requireEnv } from "./env";
import { ensureIndexes } from "./indexes";

type Cache = { client?: Promise<MongoClient>; indexed?: Promise<void> };
const g = globalThis as unknown as { __gateMongo?: Cache };
const cache: Cache = (g.__gateMongo ??= {});

/** One cached client per serverless instance; small pool. */
export function getClient(): Promise<MongoClient> {
  if (!cache.client) {
    const client = new MongoClient(requireEnv("MONGODB_URI"), {
      maxPoolSize: 5,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 8000,
      maxIdleTimeMS: 60000,
    });
    cache.client = client.connect().catch((e) => {
      cache.client = undefined; // allow retry on next request
      throw e;
    });
  }
  return cache.client;
}

export async function getDb(): Promise<Db> {
  const db = (await getClient()).db(env().MONGODB_DB);
  cache.indexed ??= ensureIndexes(db).catch((e) => {
    cache.indexed = undefined;
    throw e;
  });
  await cache.indexed;
  return db;
}
