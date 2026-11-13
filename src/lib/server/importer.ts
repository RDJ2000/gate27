import type { Db } from "mongodb";
import type { ImportFileT } from "@/core/importFile";
import { effectiveIn2027, isValidTag } from "@/core/syllabus";
import { getPaper } from "./papers";
import { loadOverrides } from "./settings";

export interface ImportResult {
  paperId: string;
  questions: number;
  keys: number;
  tagsApplied: number;
  tagsKeptManual: number;
  regionsKept: number;
  /** The paper already had a different file hash; regions may not line up with the new file. */
  hashChanged: boolean;
}

export class ImportError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

/**
 * Import the metadata produced by `npm run extract`: regions, keys, auto-tags and the PDF's hash/page count.
 * Idempotent. Never overwrites a tag the user set by hand, and (unless `overwriteRegions`) never replaces regions
 * that already exist, so boundaries adjusted in the mark tool survive a re-import.
 */
export async function importPaper(db: Db, file: ImportFileT, opts: { overwriteRegions?: boolean } = {}): Promise<ImportResult> {
  const paper = await getPaper(db, file.paperId);
  if (!paper) throw new ImportError(`Unknown paper ${file.paperId}`, 404);
  const max = paper.kind === "official" ? 65 : 200;
  if (file.questions.some((q) => q.number > max)) throw new ImportError(`Question numbers must be 1..${max}`);

  const now = new Date();
  const overrides = await loadOverrides(db);
  let tagsApplied = 0;
  let regionsKept = 0;

  const existing = await db
    .collection("questions")
    .find({ paperId: file.paperId }, { projection: { number: 1, regions: 1, tagSource: 1, subject: 1 } })
    .toArray();
  const byNumber = new Map(existing.map((e) => [e.number as number, e]));
  let tagsKeptManual = 0;

  const ops = file.questions.map((q) => {
    const prev = byNumber.get(q.number);
    const validTag = isValidTag(q.subject, q.topic);
    const subject = validTag ? q.subject : null;
    const topic = validTag ? q.topic : null;

    const manual = !!prev && (prev.tagSource === "manual" || (prev.tagSource === undefined && prev.subject != null));
    const keepRegions = !!prev && Array.isArray(prev.regions) && prev.regions.length > 0 && !opts.overwriteRegions;
    if (keepRegions) regionsKept++;
    if (manual) tagsKeptManual++;
    else if (subject) tagsApplied++;

    const set: Record<string, unknown> = {
      paperId: file.paperId,
      number: q.number,
      section: q.section,
      marks: q.marks,
      type: q.type,
      key: q.key,
      updatedAt: now,
      ...(q.label ? { label: q.label } : {}),
      ...(keepRegions ? {} : { regions: q.regions }),
      ...(manual
        ? {}
        : {
            subject,
            topic,
            inSyllabus2027: effectiveIn2027(subject, topic, overrides),
            tagSource: "auto",
            ...(q.tagConfidence !== undefined ? { tagConfidence: q.tagConfidence } : {}),
          }),
    };
    return {
      updateOne: {
        filter: { _id: `${file.paperId}:${q.number}` as never },
        update: { $set: set, $setOnInsert: { createdAt: now } },
        upsert: true,
      },
    };
  });

  await db.collection("questions").bulkWrite(ops as never, { ordered: false });
  await db
    .collection("papers")
    .updateOne({ _id: file.paperId as never }, { $set: { sha256: file.sha256, pageCount: file.pageCount, filename: file.filename, importedAt: now } });

  return {
    paperId: file.paperId,
    questions: file.questions.length,
    keys: file.questions.filter((q) => q.key).length,
    tagsApplied,
    tagsKeptManual,
    regionsKept,
    hashChanged: !!paper.sha256 && paper.sha256 !== file.sha256,
  };
}
