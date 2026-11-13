// Usage: npx tsx --env-file=.env.local scripts/db-init.mts
import { MongoClient } from "mongodb";
import { ensureIndexes } from "../src/lib/indexes";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");
const client = await new MongoClient(uri).connect();
try {
  await ensureIndexes(client.db(process.env.MONGODB_DB ?? "gate_cs_2027"));
  console.log("Indexes ensured.");
} finally {
  await client.close();
}
