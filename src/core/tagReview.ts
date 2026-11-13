export const REVIEW_BELOW = 0.6;

export interface Taggable {
  subject: string | null;
  topic: string | null;
  tagSource?: "auto" | "manual";
  tagConfidence?: number;
}

/**
 * Needs a human look: untagged, no topic (Aptitude has none), or an automatic tag with low confidence.
 * Tags you set by hand are never in the queue.
 */
export function needsReview(q: Taggable): boolean {
  if (q.tagSource === "manual") return false;
  if (!q.subject) return true;
  if (!q.topic && q.subject !== "Aptitude") return true;
  return (q.tagConfidence ?? 1) < REVIEW_BELOW;
}
