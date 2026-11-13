import { guessPaperId } from "./papers";

export type LinkState = "linked" | "not-linked" | "differs";

/** State of a paper on this device. `differs`: the local file's hash is not the one stored in Mongo. */
export function linkState(serverSha: string | null, localSha: string | null): LinkState {
  if (!localSha) return "not-linked";
  if (serverSha && serverSha !== localSha) return "differs";
  return "linked";
}

export interface PaperHash {
  _id: string;
  sha256: string | null;
}
export interface MatchResult {
  paperId: string | null;
  reason: "hash" | "filename" | "none";
  /** Matched by filename, but Mongo already holds a different hash for that paper. */
  mismatch: boolean;
  suspectKey: boolean;
}

/** Match a dropped file to a paper: stored hash first, then a filename guess on first link. */
export function matchFile(sha256: string, filename: string, papers: PaperHash[]): MatchResult {
  const suspectKey = /\b(key|answer|ans|solution)s?\b/i.test(filename.replace(/[_.-]/g, " "));
  const byHash = papers.find((p) => p.sha256 === sha256);
  if (byHash) return { paperId: byHash._id, reason: "hash", mismatch: false, suspectKey };
  const id = guessPaperId(filename);
  const paper = id ? papers.find((p) => p._id === id) : undefined;
  if (!paper) return { paperId: null, reason: "none", mismatch: false, suspectKey };
  return { paperId: paper._id, reason: "filename", mismatch: !!paper.sha256 && paper.sha256 !== sha256, suspectKey };
}
