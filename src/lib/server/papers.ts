import { randomBytes } from "node:crypto";
import type { Db } from "mongodb";
import { OFFICIAL_PAPERS } from "@/core/papers";

export interface PaperDoc {
  _id: string;
  kind: "official" | "custom";
  title: string;
  year: number | null;
  set: string | null;
  format: "ga-cs" | "q65";
  filename: string | null;
  sha256: string | null;
  pageCount: number | null;
  createdAt: Date;
}

export interface PaperView extends PaperDoc {
  markedCount: number;
  keyedCount: number;
  taggedCount: number;
}

/** Idempotent: inserts any missing official papers. */
export async function seedPapers(db: Db): Promise<void> {
  const ops = OFFICIAL_PAPERS.map((p) => ({
    updateOne: {
      filter: { _id: p._id },
      update: { $setOnInsert: { ...p, filename: null, sha256: null, pageCount: null, createdAt: new Date() } },
      upsert: true,
    },
  }));
  await db.collection<PaperDoc>("papers").bulkWrite(ops as never, { ordered: false });
}

export async function listPapers(db: Db): Promise<PaperView[]> {
  await seedPapers(db);
  const papers = await db.collection<PaperDoc>("papers").find().toArray();
  const counts = await db
    .collection("questions")
    .aggregate<{ _id: string; marked: number; keyed: number; tagged: number }>([
      {
        $group: {
          _id: "$paperId",
          marked: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ["$regions", []] } }, 0] }, 1, 0] } },
          keyed: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$key", null] }, null] }, 1, 0] } },
          tagged: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$subject", null] }, null] }, 1, 0] } },
        },
      },
    ])
    .toArray();
  const byId = new Map(counts.map((c) => [c._id, c]));
  const order = new Map(OFFICIAL_PAPERS.map((p, i) => [p._id, i]));
  return papers
    .map((p) => ({
      ...p,
      markedCount: byId.get(p._id)?.marked ?? 0,
      keyedCount: byId.get(p._id)?.keyed ?? 0,
      taggedCount: byId.get(p._id)?.tagged ?? 0,
    }))
    .sort((a, b) => (order.get(a._id) ?? 999) - (order.get(b._id) ?? 999) || a.title.localeCompare(b.title));
}

export async function getPaper(db: Db, id: string): Promise<PaperDoc | null> {
  await seedPapers(db);
  return db.collection<PaperDoc>("papers").findOne({ _id: id });
}

export async function createCustomPaper(db: Db, title: string): Promise<PaperDoc> {
  const doc: PaperDoc = {
    _id: `custom-${randomBytes(4).toString("hex")}`,
    kind: "custom",
    title: title.trim().slice(0, 80) || "Custom source",
    year: null,
    set: null,
    format: "q65",
    filename: null,
    sha256: null,
    pageCount: null,
    createdAt: new Date(),
  };
  await db.collection<PaperDoc>("papers").insertOne(doc);
  return doc;
}

export async function linkPaper(
  db: Db,
  id: string,
  link: { sha256: string; pageCount: number; filename: string; clearRegions?: boolean },
): Promise<PaperDoc | null> {
  const res = await db
    .collection<PaperDoc>("papers")
    .findOneAndUpdate(
      { _id: id },
      { $set: { sha256: link.sha256, pageCount: link.pageCount, filename: link.filename } },
      { returnDocument: "after" },
    );
  if (res && link.clearRegions) {
    await db.collection("questions").updateMany({ paperId: id }, { $set: { regions: [] } });
  }
  return res;
}
