"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatClock } from "@/core/timer";
import type { SittingSummary } from "@/lib/server/sittings";

export function SittingsClient() {
  const [rows, setRows] = useState<SittingSummary[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/sittings", { cache: "no-store" })
      .then(async (r) => (r.ok ? setRows((await r.json()).sittings) : setErr(`Server error ${r.status}`)))
      .catch(() => setErr("Could not load"));
  }, []);

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header className="flex items-baseline gap-4">
        <h1 className="text-xl font-semibold">Sittings</h1>
        <Link href="/" className="muted text-sm underline">
          Today
        </Link>
        <Link href="/drill" className="muted text-sm underline">
          New drill
        </Link>
      </header>
      {err && <p role="alert">{err}</p>}
      {rows === null && !err && <p className="muted">Loading…</p>}
      {rows?.length === 0 && <p className="muted text-sm">No sittings yet. Set up a drill, or take a full paper from the Papers screen.</p>}
      <ul className="space-y-2">
        {rows?.map((s) => (
          <li key={s._id} className="card flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm">
            <div className="min-w-48 flex-1">
              <div className="font-semibold">{s.title}</div>
              <div className="muted text-xs">
                {new Date(s.createdAt).toLocaleString()} · {s.questions} questions · {formatClock(s.durationMs)}
              </div>
            </div>
            <span className="muted">{s.status === "submitted" ? `${(Math.round((s.score ?? 0) * 100) / 100).toFixed(2)} / ${s.max}` : s.status === "active" ? "in progress" : "not started"}</span>
            <Link className={s.status === "submitted" ? "underline" : "btn !px-3 !py-1"} href={`/exam/${s._id}`}>
              {s.status === "submitted" ? "Result" : s.status === "active" ? "Resume" : "Open"}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
