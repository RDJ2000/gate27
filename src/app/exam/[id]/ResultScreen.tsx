"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CAUSES, SLOW_MS, causeLabel, reviewStats, type CauseId } from "@/core/analytics";
import { keyToText } from "@/core/csv";
import { QuestionImage } from "@/components/QuestionImage";
import type { SittingView } from "@/lib/server/sittings";

const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}`;
const COLOR: Record<string, string> = { correct: "#1e8e3e", bonus: "#1e8e3e", wrong: "#c0392b", skipped: "var(--muted)", unkeyed: "var(--fixed)" };
const LABEL: Record<string, string> = { correct: "Correct", bonus: "Marks to all", wrong: "Wrong", skipped: "Not attempted", unkeyed: "No key" };

interface Entry {
  _id: string;
  questionId: string;
  cause: CauseId;
  fix: string;
  resolvedAt?: string;
}
type Filter = "all" | "wrong" | "skipped" | "slow" | "unlogged";

/** Review after a sitting: score, split, time, and each question beside your answer and the key, with the error log. */
export function ResultScreen({ view }: { view: SittingView }) {
  const r = view.result;
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [saveMsg, setSaveMsg] = useState<Record<string, string>>({});
  const drafts = useRef<Record<string, { cause: CauseId | ""; fix: string }>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const load = useCallback(async () => {
    const res = await fetch(`/api/error-log?sittingId=${view._id}`, { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setEntries(Object.fromEntries((j.entries as Entry[]).map((e) => [e.questionId, e])));
    }
  }, [view._id]);
  useEffect(() => {
    void load();
  }, [load]);

  const byId = useMemo(() => new Map(view.qsnap.map((q) => [q.qid, q])), [view.qsnap]);
  const stats = useMemo(() => (r ? reviewStats(r.perQuestion) : null), [r]);
  if (!r || !stats) return <main className="p-6">This sitting has no result yet.</main>;

  const mistakes = r.perQuestion.filter(([, st]) => st === "wrong" || st === "skipped");
  const unlogged = mistakes.filter(([qid]) => !entries[qid]).length;
  const slowIds = new Set(stats.slow.map((s) => s.qid));

  const rows = r.perQuestion
    .map((row, i) => ({ row, i }))
    .filter(({ row: [qid, st] }) => (filter === "all" ? true : filter === "wrong" ? st === "wrong" : filter === "skipped" ? st === "skipped" : filter === "slow" ? slowIds.has(qid) : (st === "wrong" || st === "skipped") && !entries[qid]));

  /** Save the cause and fix for a question (debounced for typing, immediate for the cause menu). */
  function save(qid: string, patch: Partial<{ cause: CauseId | ""; fix: string }>, immediate: boolean) {
    const cur = drafts.current[qid] ?? { cause: entries[qid]?.cause ?? "", fix: entries[qid]?.fix ?? "" };
    const next = { ...cur, ...patch };
    drafts.current[qid] = next;
    setEntries((e) => (next.cause ? { ...e, [qid]: { ...(e[qid] ?? { _id: "", questionId: qid }), cause: next.cause as CauseId, fix: next.fix } as Entry } : e));
    if (!next.cause) return; // a cause is required before anything is stored
    clearTimeout(timers.current[qid]);
    const run = async () => {
      setSaveMsg((m) => ({ ...m, [qid]: "Saving…" }));
      const res = await fetch("/api/error-log", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ sittingId: view._id, qid, cause: next.cause, fix: next.fix }) });
      setSaveMsg((m) => ({ ...m, [qid]: res.ok ? "Saved" : "Could not save" }));
    };
    if (immediate) void run();
    else timers.current[qid] = setTimeout(() => void run(), 600);
  }

  const chip = (f: Filter, text: string, n: number) => (
    <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className="rounded border px-2 py-0.5 text-sm" style={{ borderColor: "var(--border)", background: filter === f ? "var(--accent)" : "transparent", color: filter === f ? "var(--accent-text)" : undefined }}>
      {text} ({n})
    </button>
  );

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-xl font-semibold">{view.title}</h1>
        <Link href="/" className="muted text-sm underline">Today</Link>
        <Link href="/errors" className="muted text-sm underline">Error log</Link>
        <Link href="/dashboard" className="muted text-sm underline">Dashboard</Link>
        <Link href="/sittings" className="muted text-sm underline">All sittings</Link>
      </header>

      {view.submitReason === "expired" && (
        <p className="card p-3 text-sm" role="status" style={{ borderColor: "var(--fixed)" }}>
          Time ran out, so this sitting was submitted automatically with the answers saved by the deadline.
        </p>
      )}

      <section className="card grid gap-3 p-4 sm:grid-cols-4" aria-label="Score">
        <div className="sm:col-span-2">
          <div className="muted text-xs">Score</div>
          <div className="text-3xl font-semibold">
            {fmt(r.score)} <span className="muted text-lg">/ {r.max}</span>
          </div>
        </div>
        <div>
          <div className="muted text-xs">Aptitude (GA)</div>
          <div>{fmt(r.ga.score)} / {r.ga.max}</div>
        </div>
        <div>
          <div className="muted text-xs">Computer science</div>
          <div>{fmt(r.cs.score)} / {r.cs.max}</div>
        </div>
        <div className="text-sm sm:col-span-4">
          {stats.attempted} attempted · {r.correct} correct · {r.wrong} wrong · {stats.skipped} not attempted · negative marks {fmt(r.negative)}
          {r.unkeyed ? ` · ${r.unkeyed} without a key (not scored)` : ""}
        </div>
        <div className="muted text-sm sm:col-span-4">
          Time used {mmss(stats.totalMs)} · average {mmss(stats.avgAttemptedMs)} per attempted question · {stats.slow.length} question{stats.slow.length === 1 ? "" : "s"} over 4 minutes
          {stats.longest ? ` (longest ${mmss(stats.longest.ms)}, Q${(r.perQuestion.findIndex(([q]) => q === stats.longest!.qid)) + 1})` : ""}
        </div>
      </section>

      {mistakes.length > 0 && (
        <p className="text-sm" role="status">
          {unlogged > 0 ? (
            <>
              <strong>{unlogged}</strong> of {mistakes.length} mistakes are not in your error log yet. Pick a cause and write a one-line fix for each; they feed the weekly re-solve list.
            </>
          ) : (
            <>All {mistakes.length} mistakes are logged. They will show up in your weekly re-solve.</>
          )}
        </p>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
        {chip("all", "All", r.perQuestion.length)}
        {chip("wrong", "Wrong", r.wrong)}
        {chip("skipped", "Not attempted", stats.skipped)}
        {chip("slow", "Over 4 min", stats.slow.length)}
        {chip("unlogged", "Not logged", unlogged)}
      </div>

      <ol className="space-y-4">
        {rows.map(({ row: [qid, status, awarded, timeMs], i }) => {
          const q = byId.get(qid)!;
          const a = view.answers[qid]?.response;
          const isMistake = status === "wrong" || status === "skipped";
          const entry = entries[qid];
          return (
            <li key={qid} className="card space-y-2 p-3" aria-label={`Question ${i + 1}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <strong>Q{i + 1}</strong>
                <span className="muted">
                  {q.paperId} Q{q.number} · {q.type} · {q.marks} mark{q.marks > 1 ? "s" : ""}
                  {q.subject ? ` · ${q.subject}${q.topic ? ` · ${q.topic}` : ""}` : ""}
                </span>
                <span className="font-semibold" style={{ color: COLOR[status] }}>{LABEL[status]}</span>
                <span className="font-mono">{awarded > 0 ? `+${fmt(awarded)}` : fmt(awarded)}</span>
                <span className={timeMs > SLOW_MS ? "font-semibold" : "muted"} style={timeMs > SLOW_MS ? { color: "var(--fixed)" } : undefined}>
                  {mmss(timeMs)}
                  {timeMs > SLOW_MS ? " (over 4 min)" : ""}
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
                <QuestionImage lazy paperId={q.paperId} questionId={q.qid} regions={q.regions} className="max-h-[50vh] w-full border bg-white object-contain object-top" />
                <div className="space-y-2 text-sm">
                  <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
                    <dt className="muted">Your answer</dt>
                    <dd className="font-mono">{Array.isArray(a) ? a.join(";") : a === null || a === undefined || a === "" ? "—" : String(a)}</dd>
                    <dt className="muted">Key</dt>
                    <dd className="font-mono">{keyToText(q.key as never) || "—"}</dd>
                  </dl>
                  {isMistake && (
                    <div className="space-y-1 border-t pt-2" style={{ borderColor: "var(--border)" }}>
                      <label className="block text-xs" htmlFor={`cause-${qid}`}>Why did you lose it?</label>
                      <select
                        id={`cause-${qid}`}
                        className="w-full rounded border px-2 py-1"
                        style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                        value={drafts.current[qid]?.cause ?? entry?.cause ?? ""}
                        onChange={(e) => save(qid, { cause: e.target.value as CauseId }, true)}
                      >
                        <option value="">Choose a cause…</option>
                        {CAUSES.map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                      <label className="block text-xs" htmlFor={`fix-${qid}`}>One-line fix</label>
                      <input
                        id={`fix-${qid}`}
                        maxLength={240}
                        className="w-full rounded border px-2 py-1"
                        style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                        placeholder="e.g. Re-derive before reading the options"
                        defaultValue={entry?.fix ?? ""}
                        onChange={(e) => save(qid, { fix: e.target.value }, false)}
                        onBlur={(e) => save(qid, { fix: e.target.value }, true)}
                      />
                      <div className="muted text-xs" role="status" aria-live="polite">
                        {saveMsg[qid] ?? (entry ? `Logged: ${causeLabel(entry.cause)}` : "Not logged yet")}
                        {entry?.resolvedAt ? " · resolved" : ""}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length === 0 && <p className="muted text-sm">Nothing in this view.</p>}
    </main>
  );
}
