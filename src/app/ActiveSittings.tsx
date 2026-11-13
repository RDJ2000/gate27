"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SittingSummary } from "@/lib/server/sittings";

/** Banner on Today: sittings that are running or prepared and waiting for you. */
export function ActiveSittings() {
  const [rows, setRows] = useState<SittingSummary[]>([]);
  useEffect(() => {
    fetch("/api/sittings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { sittings: [] }))
      .then((j) => setRows((j.sittings as SittingSummary[]).filter((s) => s.status !== "submitted")))
      .catch(() => undefined);
  }, []);
  if (!rows.length) return null;
  return (
    <section className="card space-y-1 p-3 text-sm" style={{ borderColor: "var(--accent)" }} aria-label="Sittings in progress" role="status">
      {rows.map((s) => (
        <div key={s._id} className="flex flex-wrap items-center gap-3">
          <span>
            <strong>{s.title}</strong> <span className="muted">{s.status === "active" ? "is running" : "is ready to start"}</span>
          </span>
          <Link className="btn !px-3 !py-1" href={`/exam/${s._id}`}>
            {s.status === "active" ? "Resume" : "Open"}
          </Link>
        </div>
      ))}
    </section>
  );
}
