"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { paperLabel } from "@/core/plan/generate";
import type { Content, LapsedItem, PlanHealth, Slot, Target } from "@/core/plan/roll";
import { linkedPapers } from "@/lib/local/db";

interface Readiness {
  title: string;
  questions: number;
  marked: number;
  keyed: number;
  ok: boolean;
}
interface PlanState {
  today: string;
  slots: Slot[];
  health: PlanHealth;
  lapsed: LapsedItem[];
  weakest: string[];
  papers: Record<string, Readiness>;
  rolledNow: { moved: number; lapsed: number };
}

const PHASES: Record<number, string> = { 1: "Phase 1: learning", 2: "Phase 2: revision round 1", 3: "Phase 3: full papers", 4: "Phase 4: final days" };
const BADGE: Record<string, { text: string; color: string }> = {
  done: { text: "done", color: "#1e8e3e" },
  skipped: { text: "skipped", color: "var(--muted)" },
  missed: { text: "moved later", color: "var(--fixed)" },
  free: { text: "free day", color: "var(--accent)" },
  pending: { text: "", color: "var(--text)" },
};
const SITTING_NOUN: Record<string, string> = { fullPaper: "Full paper", topicDrill: "Drill", sprint: "Sprint", weeklyTest: "Weekly test", subjectTest: "Subject test", resolve: "Re-solve", mixedSprint: "Mixed sprint" };

const box = { borderColor: "var(--border)" } as const;
const dateLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function TodayClient() {
  const router = useRouter();
  const [state, setState] = useState<PlanState | null>(null);
  const [linked, setLinked] = useState<Set<string> | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ key: string; text: string; code?: string; paperId?: string } | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [res, local] = await Promise.all([fetch("/api/plan", { cache: "no-store" }), linkedPapers()]);
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      setState(await res.json());
      setLinked(new Set(local.keys()));
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load the plan");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const today = useMemo(() => state?.slots.find((s) => s.date === state.today) ?? null, [state]);
  const phaseOfToday = today?.phase ?? (state && state.today < "2026-11-13" ? 1 : 4);

  async function patch(day: number, body: object) {
    setErr("");
    const res = await fetch(`/api/plan/days/${day}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(j.error ?? `Failed (${res.status})`);
      return false;
    }
    await load();
    return true;
  }
  const tickIt = (day: number, target: Target, done: boolean) => void patch(day, { action: "tick", target, done });

  async function startSitting(day: number, slotNo: 1 | 2) {
    const key = `${day}:${slotNo}`;
    setBusy(key);
    setProblem(null);
    try {
      const res = await fetch(`/api/plan/days/${day}/start`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slot: slotNo, linkedPaperIds: [...(linked ?? [])] }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        const paperId = state?.slots.find((s) => s.day === day)?.content?.sittings.find((k) => k.slot === slotNo)?.paperId;
        setProblem({ key, text: j.error ?? `Could not start (${res.status})`, code: j.code, paperId });
        setBusy(null);
        return;
      }
      router.push(`/exam/${j.sitting._id}`);
    } catch (e) {
      setProblem({ key, text: e instanceof Error ? e.message : "Could not start" });
      setBusy(null);
    }
  }

  async function moveTo(day: number, to: number) {
    const a = state!.slots.find((s) => s.day === day)!;
    const b = state!.slots.find((s) => s.day === to)!;
    let force = false;
    if (a.fixed || b.fixed) {
      if (!confirm("One of these days is a fixed full-paper day. Move it anyway? The exam schedule will no longer match the plan.")) return;
      force = true;
    }
    await patch(day, { action: "move", to, force });
  }

  if (err && !state) return <p role="alert" className="text-sm">{err}</p>;
  if (!state || !linked) return <p className="muted text-sm">Loading the plan…</p>;

  const { health, lapsed } = state;
  const behind = health.behind > 0 || state.rolledNow.moved > 0 || health.shifted > 0;
  /** Headline: how many days late today's work is (or the number of missed days, if nothing has rolled yet). */
  const slip = Math.max(health.behind, today?.content ? Math.max(0, Math.round((Date.parse(`${today.date}T00:00:00Z`) - Date.parse(`${today.content.origDate}T00:00:00Z`)) / 86400000)) : health.maxShiftDays);
  const upcoming = state.slots.filter((s) => s.date >= state.today && s.content && s.status !== "done" && s.status !== "skipped");

  // ---- one sitting row with its preflight ----
  const sittingRow = (slot: Slot, c: Content, k: Content["sittings"][number]) => {
    const key = `${slot.day}:${k.slot}`;
    const issues: { text: string; fix?: { href: string; label: string }[] }[] = [];
    if (k.kind === "fullPaper" && k.paperId) {
      const r = state.papers[k.paperId];
      const name = paperLabel(k.paperId);
      if (!r || r.questions === 0) issues.push({ text: `${name} has no marked questions yet.`, fix: [{ href: `/papers/${k.paperId}/mark`, label: "Mark it" }] });
      else if (!r.ok) issues.push({ text: `${name} is not ready: ${r.marked}/65 marked, ${r.keyed}/65 keyed.`, fix: [{ href: `/papers/${k.paperId}/mark`, label: "Mark" }, { href: `/papers/${k.paperId}/keys`, label: "Keys" }] });
      if (!linked.has(k.paperId)) issues.push({ text: `${name} is not linked on this device.`, fix: [{ href: `/papers?link=${k.paperId}`, label: "Link it" }] });
    } else if (linked.size === 0) {
      issues.push({ text: "No papers are linked on this device, so there are no questions to draw from.", fix: [{ href: "/papers", label: "Link papers" }] });
    }
    const weak = k.weakest ? state.weakest.slice(0, k.weakest).join(" and ") : "";
    const submitted = k.done;
    return (
      <li key={key} className="space-y-1 py-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={k.done} onChange={(e) => tickIt(slot.day, { kind: "sitting", slot: k.slot }, e.target.checked)} aria-label={`${k.label} done`} />
            <span style={k.done ? { textDecoration: "line-through", opacity: 0.7 } : undefined}>
              Sitting {k.slot}: {SITTING_NOUN[k.kind] ?? k.kind}
              {weak ? ` on ${weak}` : k.subject && k.kind !== "fullPaper" ? ` · ${k.subject}` : ""}
              {k.paperId && k.kind !== "fullPaper" ? ` (${paperLabel(k.paperId)} mistakes)` : ""}
              {k.paperId && k.kind === "fullPaper" ? ` · ${paperLabel(k.paperId)}` : ""}
            </span>
          </label>
          <span className="muted text-xs">
            {k.n} q · {k.minutes} min
          </span>
          {!submitted && (
            <button className="btn !px-3 !py-1 text-sm" disabled={busy === key || issues.length > 0 || slot.status === "skipped"} onClick={() => void startSitting(slot.day, k.slot)}>
              {busy === key ? "Setting up…" : k.sittingId ? "Resume / open" : "Start"}
            </button>
          )}
          {k.sittingId && (
            <Link className="text-xs underline" href={`/exam/${k.sittingId}`}>
              {submitted ? "result" : "open"}
            </Link>
          )}
        </div>
        {issues.map((i, n) => (
          <p key={n} className="text-xs" style={{ color: "var(--fixed)" }} role="alert">
            {i.text}{" "}
            {i.fix?.map((f) => (
              <Link key={f.href} href={f.href} className="mr-2 underline">
                {f.label}
              </Link>
            ))}
          </p>
        ))}
        {problem?.key === key && (
          <p className="text-xs" role="alert" style={{ color: "#c0392b" }}>
            {problem.text}{" "}
            {problem.paperId && (
              <>
                <Link className="underline" href={`/papers?link=${problem.paperId}`}>Link</Link>{" "}
                <Link className="underline" href={`/papers/${problem.paperId}/mark`}>Mark</Link>
              </>
            )}
          </p>
        )}
      </li>
    );
  };

  // ---- a day's tasks (used for today and for expanded days) ----
  const dayTasks = (slot: Slot) => {
    const c = slot.content;
    if (!c) return <p className="muted text-sm">{slot.status === "free" ? "Nothing scheduled. Use it to catch up: run a drill on your weakest subject." : "Its work was moved to a later day."}</p>;
    const weakTitle = c.study.weakest ? `${c.study.title} (${state.weakest.slice(0, c.study.weakest).join(", ")})` : c.study.title;
    return (
      <ul className="divide-y text-sm" style={{ borderColor: "var(--border)" }}>
        <li className="py-1">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={c.study.done} onChange={(e) => tickIt(slot.day, { kind: "study" }, e.target.checked)} aria-label="Study task done" />
            <span style={c.study.done ? { textDecoration: "line-through", opacity: 0.7 } : undefined}>Study: {weakTitle}</span>
          </label>
        </li>
        {c.sittings.map((k) => sittingRow(slot, c, k))}
        <li className="py-1">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={c.errorLogTask.done} onChange={(e) => tickIt(slot.day, { kind: "errorLog" }, e.target.checked)} aria-label="Error-log task done" />
            <span style={c.errorLogTask.done ? { textDecoration: "line-through", opacity: 0.7 } : undefined}>Error log: {c.errorLogTask.text}</span>
          </label>
        </li>
      </ul>
    );
  };

  return (
    <div className="space-y-6">
      {behind && (
        <section className="card space-y-1 p-3 text-sm" style={{ borderColor: "var(--fixed)" }} role="status" aria-label="Behind schedule">
          <strong style={{ color: "var(--fixed)" }}>
            {slip > 0 ? `You are ${slip} day${slip > 1 ? "s" : ""} behind.` : "Your plan has been moved later."}
          </strong>
          <div>
            {health.shifted > 0 && <>Unfinished days were rolled forward ({health.shifted} day{health.shifted > 1 ? "s" : ""} now sit later, by up to {health.maxShiftDays}). </>}
            {lapsed.length > 0 && <>{lapsed.length} day{lapsed.length > 1 ? "s" : ""} had to be dropped for lack of room. </>}
            Full-paper dates have not changed.
          </div>
          {health.missedFixed.length > 0 && (
            <div style={{ color: "var(--fixed)" }}>
              Missed full paper{health.missedFixed.length > 1 ? "s" : ""}:{" "}
              {health.missedFixed.map((d) => {
                const s = state.slots.find((x) => x.day === d)!;
                return (
                  <span key={d} className="mr-2">
                    {dateLabel(s.date)} ({s.content!.sittings[0]?.paperId ? paperLabel(s.content!.sittings[0].paperId!) : "paper"}){" "}
                    <button className="underline" onClick={() => void patch(d, { action: "skip" })}>
                      skip
                    </button>
                  </span>
                );
              })}
              <span className="muted"> (you can still sit it from the list below)</span>
            </div>
          )}
          {lapsed.length > 0 && (
            <details>
              <summary className="cursor-pointer underline">What was dropped</summary>
              <ul className="list-disc pl-5">
                {lapsed.map((l, i) => (
                  <li key={i}>
                    {dateLabel(l.origDate)}: {l.title}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <section aria-labelledby="today-h" className="space-y-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 id="today-h" className="font-semibold">
            Today · {dateLabel(state.today)}
          </h2>
          {today && (
            <span className="muted text-xs">
              Day {today.day} of 85 · {PHASES[today.phase]}
              {today.fixed ? " · fixed date" : ""}
              {today.content && today.content.origDate !== today.date ? ` · from ${dateLabel(today.content.origDate)}` : ""}
            </span>
          )}
        </div>
        {today ? (
          <div className="card p-3" style={{ borderColor: "var(--accent)" }}>
            {dayTasks(today)}
          </div>
        ) : (
          <p className="muted text-sm">{state.today < "2026-11-13" ? "The plan starts on 13 Nov 2026." : "The plan has ended. Good luck on 6 February."}</p>
        )}
        {err && (
          <p role="alert" className="text-sm" style={{ color: "#c0392b" }}>
            {err}
          </p>
        )}
        <p className="muted text-xs">
          {upcoming.length} day{upcoming.length === 1 ? "" : "s"} left with work · exam on Sat 6 Feb 2027.
        </p>
      </section>

      {[1, 2, 3, 4].map((p) => (
        <details key={p} open={p === phaseOfToday} className="space-y-2">
          <summary className="cursor-pointer font-semibold">{PHASES[p]}</summary>
          <ul className="mt-2 space-y-2">
            {state.slots
              .filter((s) => s.phase === p)
              .map((s) => {
                const b = BADGE[s.status];
                const isToday = s.date === state.today;
                const canMove = s.content && s.date >= state.today && s.status !== "done" && s.status !== "skipped";
                return (
                  <li key={s.day} id={`d-${s.date}`} className="card p-3 text-sm" style={isToday ? { background: "var(--today)", borderColor: "var(--accent)" } : undefined}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <button className="font-semibold underline-offset-2 hover:underline" aria-expanded={open === s.day} onClick={() => setOpen(open === s.day ? null : s.day)}>
                        {dateLabel(s.date)}
                      </button>
                      {s.fixed && (
                        <span className="rounded px-1.5 text-xs" style={{ color: "var(--fixed)", border: "1px solid var(--fixed)" }}>
                          fixed
                        </span>
                      )}
                      {b.text && (
                        <span className="rounded px-1.5 text-xs" style={{ color: b.color, border: `1px solid ${b.color}` }}>
                          {b.text}
                        </span>
                      )}
                      {isToday && (
                        <span className="rounded px-1.5 text-xs font-semibold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>
                          today
                        </span>
                      )}
                      <span className="min-w-0 flex-1 truncate">{s.content ? s.content.study.title : s.status === "free" ? "Free day" : "Moved to a later day"}</span>
                      {s.content && s.content.origDate !== s.date && <span className="muted text-xs">from {dateLabel(s.content.origDate)}</span>}
                    </div>
                    {open === s.day && (
                      <div className="mt-2 space-y-2">
                        {dayTasks(s)}
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          {s.content && (s.status === "pending" || s.status === "done") && (
                            <button className="underline" onClick={() => void patch(s.day, { action: "skip" })}>
                              Skip this day
                            </button>
                          )}
                          {s.status === "skipped" && (
                            <button className="underline" onClick={() => void patch(s.day, { action: "unskip" })}>
                              Unskip
                            </button>
                          )}
                          {canMove && (
                            <label className="flex items-center gap-1">
                              Move / swap with
                              <select
                                className="rounded border px-1 py-0.5"
                                style={{ ...box, background: "var(--bg)" }}
                                value=""
                                aria-label={`Move or swap ${dateLabel(s.date)}`}
                                onChange={(e) => e.target.value && void moveTo(s.day, Number(e.target.value))}
                              >
                                <option value="">Choose a date…</option>
                                {state.slots
                                  .filter((o) => o.day !== s.day && o.date >= state.today && o.status !== "done" && o.status !== "skipped")
                                  .map((o) => (
                                    <option key={o.day} value={o.day}>
                                      {dateLabel(o.date)}
                                      {o.fixed ? " (fixed)" : ""}
                                      {o.content ? ` — ${o.content.study.title.slice(0, 40)}` : " — free"}
                                    </option>
                                  ))}
                              </select>
                            </label>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
          </ul>
        </details>
      ))}
    </div>
  );
}
