import { BSON, type Db } from "mongodb";
import { z } from "zod";

/** Collections that make up your data. `loginAttempts` is deliberately left out. */
export const COLLECTIONS = ["papers", "questions", "planDays", "sittings", "errorLog", "settings"] as const;
export type CollectionName = (typeof COLLECTIONS)[number];
export const isCollection = (s: string): s is CollectionName => (COLLECTIONS as readonly string[]).includes(s);

export const EXPORT_FORMAT = "gate-cs-2027-export";
export const EXPORT_VERSION = 1;

/** Page sizes keep every response well under serverless body limits (4.5 MB on Vercel). */
const PAGE: Record<CollectionName, number> = { papers: 100, questions: 150, planDays: 100, sittings: 25, errorLog: 300, settings: 50 };

export interface ExportPage {
  collection: CollectionName;
  total: number;
  skip: number;
  next: number | null;
  /** Extended-JSON documents (ObjectIds and Dates survive the round trip). */
  docs: unknown[];
}

export async function exportPage(db: Db, collection: CollectionName, skip = 0): Promise<ExportPage> {
  const col = db.collection(collection);
  const [total, docs] = await Promise.all([col.estimatedDocumentCount(), col.find().sort({ _id: 1 }).skip(skip).limit(PAGE[collection]).toArray()]);
  const end = skip + docs.length;
  return { collection, total, skip, next: end < total ? end : null, docs: docs.map((d) => BSON.EJSON.serialize(d, { relaxed: false })) };
}

export const ImportBody = z.object({ collection: z.string(), docs: z.array(z.record(z.string(), z.unknown())).max(500) });

/** Upsert documents by _id. Existing documents with the same _id are replaced. */
export async function importDocs(db: Db, collection: string, rawDocs: Record<string, unknown>[]): Promise<number> {
  if (!isCollection(collection)) throw new RangeError(`Unknown collection ${collection}`);
  if (!rawDocs.length) return 0;
  const docs = rawDocs.map((d) => BSON.EJSON.deserialize(d, { relaxed: false }) as Record<string, unknown>);
  for (const d of docs) if (d._id === undefined || d._id === null) throw new RangeError(`A document in ${collection} has no _id`);
  await db.collection(collection).bulkWrite(docs.map((d) => ({ replaceOne: { filter: { _id: d._id as never }, replacement: d as never, upsert: true } })), { ordered: false });
  return docs.length;
}

/** Empty collections before a full restore. */
export async function clearCollections(db: Db, names: string[]): Promise<void> {
  for (const n of names) {
    if (!isCollection(n)) throw new RangeError(`Unknown collection ${n}`);
    await db.collection(n).deleteMany({});
  }
}
