"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CAUSES, causeLabel } from "@/core/analytics";
import { subjectNames } from "@/core/syllabus";
import { linkedPapers } from "@/lib/local/db";

interface Entry {
  _id: string;
  questionId: string;
  sittingId: string;
  paperId: string;
  number: number;
  subject: string | null;
  topic: string | null;
  cause: string;
  fix: string;
  createdAt: string;
  resolvedAt?: string;
}

const sel = "rounded border px-2 py-1 text-sm";
const selStyle = { borderColor: "var(--border)", background: "var(--bg)" } as const;

/** Every logged mistake, with its cause and fix. The weekly re-solve is built from the open ones. */
export function ErrorsClient() {
  const router = useRouter();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [status, setStatus] = useState<"open" | "resolved" | "all">("open");
  const [subject, setSubject] = useState("");
  const [cause, setCause] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ status });
    if (subject) p.set("subject", subject);
    if (cause) p.set("cause", cause);
    const res = await fetch(`/api/error-log?${p}`, { cache: "no-store" });
    if (!res.ok) return setErr(`Server error ${res.status}`);
    setEntries((await res.json()).entries);
    setErr("");
  }, [status, subject, cause]);
  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entries ?? []) m.set(e.cause, (m.get(e.cause) ?? 0) + 1);
    return m;
  }, [entries]);

  async function resolve(e: Entry, resolved: boolean) {
    const res = await fetch(`/api/error-log/${encodeURIComponent(e._id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ resolved }) });
    if (res.ok) await load();
    else setErr("Could not update the entry");
  }

  async function weekly() {
    setBusy(true);
    setErr("");
    try {
      const linked = [...(await linkedPapers()).keys()];
      const res = await fetch("/api/error-log/resolve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ linkedPaperIds: linked }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Could not set up the re-solve (${res.status})`);
      router.push(`/exam/${j.sitting._id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not set up the re-solve");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-xl font-semibold">Error log</h1>
        <Link href="/" className="muted text-sm underline">Today</Link>
        <Link href="/dashboard" className="muted text-sm underline">Dashboard</Link>
        <Link href="/sittings" className="muted text-sm underline">Sittings</Link>
      </header>

      <section className="card flex flex-wrap items-center gap-3 p-3" aria-label="Weekly re-solve">
        <div className="min-w-48 flex-1 text-sm">
          <strong>Weekly re-solve</strong>
          <div className="muted text-xs">Up to 15 of your open mistakes from the last week (older ones if it was quiet), run as a timed drill. Getting one right closes it here.</div>
        </div>
        <button className="btn" onClick={() => void weekly()} disabled={busy}>
          {busy ? "Setting up…" : "Run weekly re-solve"}
        </button>
      </section>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
        {(["open", "resolved", "all"] as const).map((s) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className="rounded border px-2 py-0.5 text-sm" style={{ borderColor: "var(--border)", background: status === s ? "var(--accent)" : "transparent", color: status === s ? "var(--accent-text)" : undefined }}>
            {s === "open" ? "Open" : s === "resolved" ? "Resolved" : "All"}
          </button>
        ))}
        <select className={sel} style={selStyle} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
          <option value="">Any subject</option>
          {subjectNames.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select className={sel} style={selStyle} value={cause} onChange={(e) => setCause(e.target.value)} aria-label="Cause">
          <option value="">Any cause</option>
          {CAUSES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </div>

      {err && <p role="alert" className="text-sm" style={{ color: "#c0392b" }}>{err}</p>}
      {entries === null && !err && <p className="muted">Loading…</p>}
      {entries && (
        <p className="muted text-xs">
          {entries.length} entr{entries.length === 1 ? "y" : "ies"}
          {entries.length > 0 && ` · ${CAUSES.map((c) => `${c.label} ${counts.get(c.id) ?? 0}`).join(" · ")}`}
        </p>
      )}
      {entries?.length === 0 && <p className="muted text-sm">Nothing here. After a sitting, log the cause of each wrong or skipped question on its review page.</p>}

      <ul className="space-y-2">
        {entries?.map((e) => (
          <li key={e._id} className="card space-y-1 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <strong>
                {e.paperId} Q{e.number}
              </strong>
              <span className="muted">{e.subject ? `${e.subject}${e.topic ? ` · ${e.topic}` : ""}` : "untagged"}</span>
              <span className="rounded border px-1.5 text-xs" style={{ borderColor: "var(--border)" }}>{causeLabel(e.cause)}</span>
              <span className="muted text-xs">{new Date(e.createdAt).toLocaleDateString()}</span>
              {e.resolvedAt && <span className="text-xs" style={{ color: "#1e8e3e" }}>resolved</span>}
              <span className="ml-auto flex items-center gap-3 text-xs">
                <Link className="underline" href={`/exam/${e.sittingId}`}>review</Link>
                <button className="underline" onClick={() => void resolve(e, !e.resolvedAt)}>
                  {e.resolvedAt ? "Reopen" : "Mark resolved"}
                </button>
              </span>
            </div>
            <div>{e.fix ? <>Fix: {e.fix}</> : <span className="muted">No fix written yet.</span>}</div>
          </li>
        ))}
      </ul>
    </main>
  );
}
