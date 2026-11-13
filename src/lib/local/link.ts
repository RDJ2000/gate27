import { matchFile, type MatchResult } from "@/core/link";
import { clearCropsFor, localDb, requestPersistence } from "./db";
import { openPdf, sha256Hex } from "./pdf";

export interface PaperRow {
  _id: string;
  sha256: string | null;
}

export interface Analyzed extends MatchResult {
  file: File;
  sha256: string;
  pageCount: number;
  error?: string;
}

/** Hash the file on this device, count pages, and match it to a paper. */
export async function analyzeFile(file: File, papers: PaperRow[]): Promise<Analyzed> {
  try {
    const buf = await file.arrayBuffer();
    const sha256 = await sha256Hex(buf);
    const doc = await openPdf(buf);
    const pageCount = doc.numPages;
    await doc.loadingTask.destroy();
    return { file, sha256, pageCount, ...matchFile(sha256, file.name, papers) };
  } catch (e) {
    return { file, sha256: "", pageCount: 0, paperId: null, reason: "none", mismatch: false, suspectKey: false, error: e instanceof Error ? e.message : "Not a readable PDF" };
  }
}

/**
 * Store the PDF on this device, then tell the server only its hash, page count and filename.
 * `clearRegions` is used for the "re-mark" choice when the file differs from the one that was marked.
 */
export async function commitLink(a: Analyzed, paperId: string, opts: { clearRegions?: boolean } = {}): Promise<void> {
  const db = localDb();
  await db.pdfs.put({ paperId, sha256: a.sha256, name: a.file.name, size: a.file.size, pageCount: a.pageCount, blob: a.file, linkedAt: Date.now() });
  await clearCropsFor(paperId);
  void requestPersistence();
  const res = await fetch(`/api/papers/${encodeURIComponent(paperId)}/link`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sha256: a.sha256, pageCount: a.pageCount, filename: a.file.name, clearRegions: !!opts.clearRegions }),
  });
  if (!res.ok) throw new Error(`Saved on this device, but the server rejected the link (${res.status})`);
}
