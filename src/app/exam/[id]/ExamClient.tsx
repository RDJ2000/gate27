"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bestOffset } from "@/core/timer";
import type { SittingView } from "@/lib/server/sittings";
import { ExamScreen } from "./ExamScreen";
import { PrepareScreen } from "./PrepareScreen";
import { ResultScreen } from "./ResultScreen";

/** Loads a sitting and shows the right screen for its phase. The server owns the clock; this keeps an offset to it. */
export function ExamClient({ id }: { id: string }) {
  const [view, setView] = useState<SittingView | null>(null);
  const [error, setError] = useState("");
  const samples = useRef<{ serverNow: number; sent: number; received: number }[]>([]);
  const offset = useRef(0);

  const sample = useCallback((serverNow: number, sent: number, received: number) => {
    samples.current = [...samples.current.slice(-7), { serverNow, sent, received }];
    offset.current = bestOffset(samples.current);
  }, []);

  const load = useCallback(async () => {
    try {
      const sent = Date.now();
      const res = await fetch(`/api/sittings/${id}`, { cache: "no-store" });
      const received = Date.now();
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Could not load this sitting (${res.status})`);
      sample(j.sitting.serverNow, sent, received);
      setView(j.sitting);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load");
    }
  }, [id, sample]);

  /** Re-estimate the offset (called every minute and when the tab becomes visible again). */
  const syncClock = useCallback(async () => {
    try {
      const sent = Date.now();
      const res = await fetch("/api/time", { cache: "no-store" });
      const received = Date.now();
      if (res.ok) sample((await res.json()).now, sent, received);
    } catch {
      /* offline: keep the last offset */
    }
  }, [sample]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !view) {
    return (
      <main className="mx-auto max-w-md space-y-3 p-6" role="alert">
        <p>{error}</p>
        <button className="btn" onClick={() => void load()}>
          Retry
        </button>
      </main>
    );
  }
  if (!view) return <main className="p-6 muted">Loading…</main>;

  if (view.status === "prepared") return <PrepareScreen view={view} onStarted={load} />;
  if (view.status === "active") return <ExamScreen key={view._id} view={view} offset={offset} reload={load} syncClock={syncClock} />;
  return <ResultScreen view={view} />;
}
