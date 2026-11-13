"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatClock } from "@/core/timer";
import { MissingPapers } from "@/components/MissingPapers";
import { prepareCrops } from "@/lib/local/crops";
import type { SittingView } from "@/lib/server/sittings";

/**
 * Before the clock starts: render and cache every question on this device. The Start button stays disabled until
 * all of them are ready, so no exam time is spent waiting for images.
 */
export function PrepareScreen({ view, onStarted }: { view: SittingView; onStarted: () => void }) {
  const [progress, setProgress] = useState({ done: 0, total: view.qsnap.length });
  const [failed, setFailed] = useState<string[] | null>(null);
  const [round, setRound] = useState(0);
  const [starting, setStarting] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let dead = false;
    setFailed(null);
    setProgress({ done: 0, total: view.qsnap.length });
    void prepareCrops(
      view.qsnap.map((q) => ({ paperId: q.paperId, questionId: q.qid, regions: q.regions })),
      (done, total) => !dead && setProgress({ done, total }),
    ).then((f) => !dead && setFailed(f));
    return () => {
      dead = true;
    };
  }, [view, round]);

  const papers = useMemo(() => [...new Set(view.qsnap.map((q) => q.paperId))], [view]);
  const ready = failed !== null && failed.length === 0;
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of view.qsnap) m.set(q.paperId, (m.get(q.paperId) ?? 0) + 1);
    return [...m.entries()].map(([p, n]) => `${p} ×${n}`).join(", ");
  }, [view]);

  async function start() {
    setStarting(true);
    setErr("");
    try {
      const res = await fetch(`/api/sittings/${view._id}/start`, { method: "POST" });
      if (!res.ok) throw new Error(`Could not start (${res.status})`);
      onStarted();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not start");
      setStarting(false);
    }
  }

  async function discard() {
    await fetch(`/api/sittings/${view._id}`, { method: "DELETE" });
    window.location.assign("/");
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-8">
      <h1 className="text-xl font-semibold">{view.title}</h1>
      <p className="muted text-sm">
        {view.qsnap.length} questions · {formatClock(view.durationMs)} · from {counts}
      </p>
      {view.notes && view.notes.length > 0 && (
        <ul className="card list-disc space-y-1 p-3 pl-7 text-sm">
          {view.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}

      <div className="space-y-1" aria-live="polite">
        <div className="text-sm">
          {failed === null ? `Preparing questions… ${progress.done} of ${progress.total}` : ready ? "All questions are ready on this device." : `${failed.length} question(s) could not be prepared.`}
        </div>
        <progress className="w-full" value={progress.done} max={progress.total} aria-label="Preparing questions" />
      </div>

      {failed && failed.length > 0 && <MissingPapers paperIds={papers} onLinked={() => setRound((r) => r + 1)} />}

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={!ready || starting} onClick={() => void start()}>
          {starting ? "Starting…" : `Start ${formatClock(view.durationMs)} sitting`}
        </button>
        <button className="muted text-sm underline" onClick={() => void discard()}>
          Discard
        </button>
        <Link href="/" className="muted text-sm underline">
          Back
        </Link>
      </div>
      <p className="muted text-xs">The timer starts on the server when you press Start. Refreshing or reopening this page does not pause or restart it.</p>
      {err && (
        <p role="alert" style={{ color: "#c0392b" }} className="text-sm">
          {err}
        </p>
      )}
    </main>
  );
}
