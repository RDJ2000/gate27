import type { PDFDocumentProxy } from "pdfjs-dist";
import { cropKey, type Region } from "@/core/regions";
import { localDb } from "./db";
import { canvasToBlob, openPdf, renderRegions } from "./pdf";

export const CROP_SCALE = 2;

export interface CropRequest {
  paperId: string;
  questionId: string;
  regions: Region[];
}

/** Return the cached crop Blob for a question, rendering and caching it from the local PDF if needed. null = paper not linked here. */
export async function getCrop(req: CropRequest, session?: { doc?: PDFDocumentProxy }): Promise<Blob | null> {
  const db = localDb();
  const pdf = await db.pdfs.get(req.paperId);
  if (!pdf) return null;
  const key = cropKey(req.paperId, pdf.sha256, req.questionId, req.regions, CROP_SCALE);
  const hit = await db.crops.get(key);
  if (hit) return hit.blob;
  const doc = session?.doc ?? (await openPdf(pdf.blob));
  if (session && !session.doc) session.doc = doc;
  const canvas = await renderRegions(doc, req.regions, CROP_SCALE);
  const blob = await canvasToBlob(canvas);
  await db.crops.put({ key, paperId: req.paperId, blob, width: canvas.width, height: canvas.height, createdAt: Date.now() });
  return blob;
}

/**
 * Render and cache every crop of a sitting before its timer starts.
 * Resolves with the ids that could not be prepared (paper not linked, or render error).
 */
export async function prepareCrops(reqs: CropRequest[], onProgress?: (done: number, total: number) => void): Promise<string[]> {
  const failed: string[] = [];
  const sessions = new Map<string, { doc?: PDFDocumentProxy }>();
  let done = 0;
  for (const r of reqs) {
    try {
      const s = sessions.get(r.paperId) ?? {};
      sessions.set(r.paperId, s);
      if (!(await getCrop(r, s))) failed.push(r.questionId);
    } catch {
      failed.push(r.questionId);
    }
    onProgress?.(++done, reqs.length);
  }
  for (const s of sessions.values()) await s.doc?.loadingTask.destroy();
  return failed;
}
