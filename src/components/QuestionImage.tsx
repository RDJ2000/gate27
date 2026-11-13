"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Region } from "@/core/regions";
import { getCrop } from "@/lib/local/crops";

/** Draws a question from the local PDF. If the paper is not linked on this device, shows a placeholder and never blocks anything else. */
export function QuestionImage({ paperId, questionId, regions, className }: { paperId: string; questionId: string; regions: Region[]; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unlinked" | "error">("loading");
  const sig = JSON.stringify(regions);

  useEffect(() => {
    let revoked: string | null = null;
    let cancelled = false;
    setState("loading");
    getCrop({ paperId, questionId, regions })
      .then((blob) => {
        if (cancelled) return;
        if (!blob) return setState("unlinked");
        revoked = URL.createObjectURL(blob);
        setUrl(revoked);
        setState("ready");
      })
      .catch(() => !cancelled && setState("error"));
    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperId, questionId, sig]);

  if (state === "ready" && url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={`Question ${questionId}`} className={className} />;
  }
  return (
    <div className={`card flex min-h-24 items-center justify-center p-4 text-sm ${className ?? ""}`} role="status">
      {state === "loading" && <span className="muted">Rendering…</span>}
      {state === "error" && <span>Could not render this question.</span>}
      {state === "unlinked" && (
        <span>
          This paper is not linked on this device.{" "}
          <Link className="underline" href={`/papers?link=${encodeURIComponent(paperId)}`}>
            Link this paper
          </Link>
        </span>
      )}
    </div>
  );
}
