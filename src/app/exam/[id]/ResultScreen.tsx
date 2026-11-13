"use client";

import Link from "next/link";
import { keyToText } from "@/core/csv";
import type { SittingView } from "@/lib/server/sittings";

const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const COLOR: Record<string, string> = { correct: "#1e8e3e", bonus: "#1e8e3e", wrong: "#c0392b", skipped: "var(--muted)", unkeyed: "var(--fixed)" };

/** Compact result right after submitting. The full review (error log, analytics) is built in step 7. */
export function ResultScreen({ view }: { view: SittingView }) {
  const r = view.result;
  if (!r) return <main className="p-6">This sitting has no result yet.</main>;
  const byId = new Map(view.qsnap.map((q) => [q.qid, q]));
  const attempted = r.correct + r.wrong;
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-semibold">{view.title}</h1>
        <Link href="/" className="muted text-sm underline">
          Today
        </Link>
        <Link href="/sittings" className="muted text-sm underline">
          All sittings
        </Link>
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
          <div>
            {fmt(r.ga.score)} / {r.ga.max}
          </div>
        </div>
        <div>
          <div className="muted text-xs">Computer science</div>
          <div>
            {fmt(r.cs.score)} / {r.cs.max}
          </div>
        </div>
        <div className="sm:col-span-4 text-sm">
          {attempted} attempted · {r.correct} correct · {r.wrong} wrong · {r.skipped} skipped · negative marks {fmt(r.negative)}
          {r.unkeyed ? ` · ${r.unkeyed} without a key (not scored)` : ""}
        </div>
      </section>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="muted text-left text-xs">
              <th className="py-1 pr-2">#</th>
              <th className="pr-2">Paper Q</th>
              <th className="pr-2">Result</th>
              <th className="pr-2">Marks</th>
              <th className="pr-2">Your answer</th>
              <th className="pr-2">Key</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {r.perQuestion.map(([qid, status, awarded, timeMs], i) => {
              const q = byId.get(qid)!;
              const a = view.answers[qid]?.response;
              return (
                <tr key={qid} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="py-1 pr-2">{i + 1}</td>
                  <td className="pr-2">
                    {q.paperId} Q{q.number}
                  </td>
                  <td className="pr-2" style={{ color: COLOR[status] }}>
                    {status}
                  </td>
                  <td className="pr-2 font-mono">{awarded > 0 ? `+${fmt(awarded)}` : fmt(awarded)}</td>
                  <td className="pr-2 font-mono">{Array.isArray(a) ? a.join(";") : (a ?? "—")}</td>
                  <td className="pr-2 font-mono">{keyToText(q.key as never) || "—"}</td>
                  <td className={timeMs > 240_000 ? "font-semibold" : ""}>{Math.round(timeMs / 1000)}s</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
