"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { causeLabel } from "@/core/analytics";
import type { Dashboard } from "@/lib/server/dashboard";

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
const dateShort = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** Full-paper scores over time against the target line. One series, so no legend; a table view sits below. */
function TrendChart({ trend, target }: { trend: Dashboard["trend"]; target: number }) {
  const W = 640;
  const H = 240;
  const m = { l: 36, r: 16, t: 14, b: 28 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const lo = Math.min(0, ...trend.map((p) => p.score));
  const y = (v: number) => m.t + ih - ((v - lo) / (100 - lo)) * ih;
  const x = (i: number) => m.l + (trend.length <= 1 ? iw / 2 : (i / (trend.length - 1)) * iw);
  const ticks = [lo, 25, 50, 75, 100].filter((t, i, a) => t >= lo && a.indexOf(t) === i);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Full-paper scores: ${trend.map((p) => `${p.title} ${fmt(p.score)}`).join(", ") || "none yet"}. Target ${target}.`} className="w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth="1" />
          <text x={m.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{t}</text>
        </g>
      ))}
      <line x1={m.l} x2={W - m.r} y1={y(target)} y2={y(target)} stroke="var(--text)" strokeWidth="1.5" strokeDasharray="6 4" />
      <text x={W - m.r} y={y(target) - 5} textAnchor="end" fontSize="11" fill="var(--text)">Target {target}</text>
      {trend.length > 1 && <polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={trend.map((p, i) => `${x(i)},${y(p.score)}`).join(" ")} />}
      {trend.map((p, i) => (
        <g key={p.id}>
          <circle cx={x(i)} cy={y(p.score)} r="5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2">
            <title>{`${p.title}: ${fmt(p.score)} / ${p.max} (GA ${fmt(p.ga)}, CS ${fmt(p.cs)}) on ${dateShort(p.at)}`}</title>
          </circle>
          <text x={x(i)} y={y(p.score) - 10} textAnchor="middle" fontSize="11" fill="var(--text)">{fmt(p.score)}</text>
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted)">{p.paperId ?? dateShort(p.at)}</text>
        </g>
      ))}
    </svg>
  );
}

/** Horizontal bars with the value at the end of each bar. One hue; the label wears text ink. */
function Bars({ rows, unit = "", max }: { rows: { label: string; value: number; note?: string }[]; unit?: string; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-1.5" role="list">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[9rem_1fr_auto] items-center gap-2 text-sm">
          <span className="truncate" title={r.label}>{r.label}</span>
          <span className="h-3 rounded-r" style={{ background: "var(--border)" }}>
            <span className="block h-3 rounded-r" style={{ width: `${Math.max(1, (r.value / top) * 100)}%`, background: "var(--accent)" }} title={`${r.label}: ${fmt(r.value)}${unit}${r.note ? ` (${r.note})` : ""}`} />
          </span>
          <span className="w-24 text-right font-mono text-xs">
            {fmt(r.value)}
            {unit}
            {r.note && <span className="muted"> {r.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DashboardClient() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [err, setErr] = useState("");
  const [scope, setScope] = useState<"all" | "full">("all");

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then(async (r) => (r.ok ? setD(await r.json()) : setErr(`Server error ${r.status}`)))
      .catch(() => setErr("Could not load the dashboard"));
  }, []);

  if (err) return <main className="p-6" role="alert">{err}</main>;
  if (!d) return <main className="p-6 muted">Loading…</main>;

  const last = d.trend[d.trend.length - 1];
  const best = d.trend.length ? Math.max(...d.trend.map((p) => p.score)) : null;
  const lost = scope === "all" ? d.lostAll : d.lostFull;
  const causeRows = d.causes.filter((c) => c.count > 0).map((c) => ({ label: causeLabel(c.cause), value: c.count }));
  const worstTopics = d.topics.filter((t) => t.attempted >= 1).slice(0, 12);
  const card = "card p-4 space-y-2";

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <Link href="/" className="muted text-sm underline">Today</Link>
        <Link href="/errors" className="muted text-sm underline">Error log</Link>
        <Link href="/sittings" className="muted text-sm underline">Sittings</Link>
      </header>

      <section className="grid gap-3 sm:grid-cols-4" aria-label="Headline numbers">
        <div className={card}>
          <div className="muted text-xs">Latest full paper</div>
          <div className="text-2xl font-semibold">{last ? fmt(last.score) : "–"}<span className="muted text-sm"> / 100</span></div>
          <div className="muted text-xs">{last ? `${last.score >= d.target ? "At or above" : `${fmt(d.target - last.score)} below`} the target of ${d.target}` : "No full paper yet"}</div>
        </div>
        <div className={card}>
          <div className="muted text-xs">Best full paper</div>
          <div className="text-2xl font-semibold">{best !== null ? fmt(best) : "–"}</div>
          <div className="muted text-xs">{d.trend.length} sat</div>
        </div>
        <div className={card}>
          <div className="muted text-xs">Plan days done</div>
          <div className="text-2xl font-semibold">{d.plan.done}<span className="muted text-sm"> / {d.plan.total}</span></div>
          <div className="muted text-xs">{d.plan.skipped} skipped · {d.plan.moved} moved later</div>
        </div>
        <div className={card}>
          <div className="muted text-xs">Days remaining</div>
          <div className="text-2xl font-semibold">{d.plan.calendarDaysToExam}</div>
          <div className="muted text-xs">{d.plan.daysLeftWithWork} with work left · exam {d.plan.examDate}</div>
        </div>
      </section>

      <section className={card} aria-labelledby="trend-h">
        <h2 id="trend-h" className="font-semibold">Full-paper score against the target of {d.target}</h2>
        {d.trend.length === 0 ? <p className="muted text-sm">Sit a full paper and it will appear here.</p> : <TrendChart trend={d.trend} target={d.target} />}
        {d.trend.length > 0 && (
          <details>
            <summary className="muted cursor-pointer text-xs">Table view</summary>
            <table className="mt-1 w-full text-xs">
              <thead><tr className="muted text-left"><th>Paper</th><th>Date</th><th>Score</th><th>GA</th><th>CS</th></tr></thead>
              <tbody>{d.trend.map((p) => (<tr key={p.id}><td>{p.title}</td><td>{dateShort(p.at)}</td><td>{fmt(p.score)}/{p.max}</td><td>{fmt(p.ga)}</td><td>{fmt(p.cs)}</td></tr>))}</tbody>
            </table>
          </details>
        )}
      </section>

      <section className={card} aria-labelledby="lost-h">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="lost-h" className="font-semibold">Marks lost by subject</h2>
          <div className="flex gap-1" role="group" aria-label="Which sittings">
            {(["all", "full"] as const).map((s) => (
              <button key={s} aria-pressed={scope === s} onClick={() => setScope(s)} className="rounded border px-2 py-0.5 text-xs" style={{ borderColor: "var(--border)", background: scope === s ? "var(--accent)" : "transparent", color: scope === s ? "var(--accent-text)" : undefined }}>
                {s === "all" ? "All sittings" : "Full papers only"}
              </button>
            ))}
          </div>
        </div>
        {lost.length === 0 ? <p className="muted text-sm">No results yet.</p> : <Bars rows={lost.map((l) => ({ label: l.subject, value: l.lost, note: `of ${l.offered}` }))} />}
        <p className="muted text-xs">A wrong or skipped question loses its marks, plus the negative penalty on a wrong MCQ, so the total can exceed the marks offered.{d.weakest.length ? ` Weakest by rate: ${d.weakest.join(", ")}.` : ""}</p>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className={card} aria-labelledby="topic-h">
          <h2 id="topic-h" className="font-semibold">Accuracy by topic (weakest first)</h2>
          {worstTopics.length === 0 ? <p className="muted text-sm">No tagged answers yet.</p> : (
            <Bars max={100} unit="%" rows={worstTopics.map((t) => ({ label: `${t.topic}`, value: t.accuracy * 100, note: `${t.correct}/${t.attempted}` }))} />
          )}
          <p className="muted text-xs">Correct out of answered questions. Skipped ones are not counted.</p>
        </section>

        <section className={card} aria-labelledby="cause-h">
          <h2 id="cause-h" className="font-semibold">Why marks were lost</h2>
          {causeRows.length === 0 ? <p className="muted text-sm">Log the cause of your mistakes on each review page.</p> : <Bars rows={causeRows} />}
          <p className="muted text-xs">{d.openErrors} open · {d.resolvedErrors} resolved. <Link href="/errors" className="underline">Open the error log</Link></p>
        </section>
      </div>
    </main>
  );
}
