"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Region } from "@/core/regions";
import { getCrop } from "@/lib/local/crops";

/**
 * Draws a question from the local PDF. If the paper is not linked on this device, shows a placeholder and never blocks
 * anything else. With `lazy`, rendering starts only when the image is near the viewport (long review lists).
 */
export function QuestionImage({ paperId, questionId, regions, className, lazy = false }: { paperId: string; questionId: string; regions: Region[]; className?: string; lazy?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unlinked" | "error">("loading");
  const [near, setNear] = useState(!lazy);
  const box = useRef<HTMLDivElement>(null);
  const sig = JSON.stringify(regions);

  useEffect(() => {
    if (near || !box.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "800px 0px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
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
  }, [paperId, questionId, sig, near]);

  if (state === "ready" && url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={`Question ${questionId}`} className={className} />;
  }
  return (
    <div ref={box} className={`card flex min-h-24 items-center justify-center p-4 text-sm ${className ?? ""}`} role="status">
      {(state === "loading" || !near) && <span className="muted">Rendering…</span>}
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
