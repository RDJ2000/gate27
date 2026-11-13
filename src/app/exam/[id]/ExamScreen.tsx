"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { formatClock, remainingMs } from "@/core/timer";
import { isAttempted } from "@/core/scoring";
import { Calculator } from "@/components/Calculator";
import { MissingPapers } from "@/components/MissingPapers";
import { QuestionImage } from "@/components/QuestionImage";
import { Scratchpad } from "@/components/Scratchpad";
import { prepareCrops } from "@/lib/local/crops";
import { useAutosave } from "@/lib/exam/useAutosave";
import type { AnswerRec, SittingView } from "@/lib/server/sittings";

type Rec = AnswerRec;
const blank = (): Rec => ({ response: null, marked: false, visited: false, timeMs: 0 });
const OPTS = ["A", "B", "C", "D"] as const;

type PaletteState = "unvisited" | "unanswered" | "answered" | "marked" | "answered-marked";
const stateOf = (type: "MCQ" | "MSQ" | "NAT", r: Rec | undefined): PaletteState => {
  if (!r || !r.visited) return "unvisited";
  const a = isAttempted(type, r.response);
  return r.marked ? (a ? "answered-marked" : "marked") : a ? "answered" : "unanswered";
};
const COLORS: Record<PaletteState, { bg: string; fg: string; border?: string; label: string }> = {
  unvisited: { bg: "transparent", fg: "var(--text)", border: "var(--border)", label: "Not visited" },
  unanswered: { bg: "#c0392b", fg: "#fff", label: "Not answered" },
  answered: { bg: "#1e8e3e", fg: "#fff", label: "Answered" },
  marked: { bg: "#7b3fc4", fg: "#fff", label: "Marked for review" },
  "answered-marked": { bg: "#7b3fc4", fg: "#fff", label: "Answered and marked for review" },
};

export function ExamScreen({ view, offset, reload, syncClock }: { view: SittingView; offset: RefObject<number>; reload: () => Promise<void>; syncClock: () => Promise<void> }) {
  const deadline = view.deadlineAt!;
  const qs = view.qsnap;
  const [ans, setAns] = useState<Record<string, Rec>>(() => ({ ...view.answers }));
  const [idx, setIdx] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [calc, setCalc] = useState(false);
  const [pad, setPad] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [linkTick, setLinkTick] = useState(0);
  const [showPalette, setShowPalette] = useState(false);
  const [err, setErr] = useState("");
  const enteredAt = useRef(Date.now());
  const timeBefore = useRef<Record<string, number>>(Object.fromEntries(Object.entries(view.answers).map(([k, v]) => [k, v.timeMs])));
  const autoSubmitted = useRef(false);

  const { queue, drain, status } = useAutosave(view._id, true, () => void reload());
  const q = qs[idx];
  const remaining = remainingMs(deadline, now, offset.current ?? 0);

  // ---- helpers ----
  const spent = useCallback((qid: string) => (timeBefore.current[qid] ?? 0) + (Date.now() - enteredAt.current), []);

  const write = useCallback(
    (qid: string, patch: Partial<Rec>, withTime = true) => {
      setAns((prev) => {
        const cur = prev[qid] ?? blank();
        const next: Rec = { ...cur, ...patch, visited: true, timeMs: withTime && qid === qs[idxRef.current]?.qid ? spent(qid) : (patch.timeMs ?? cur.timeMs) };
        queue(qid, next);
        return { ...prev, [qid]: next };
      });
    },
    [queue, qs, spent],
  );
  const idxRef = useRef(0);
  idxRef.current = idx;

  /** Leave the current question: bank its time and mark it visited, then move. */
  const go = useCallback(
    (to: number) => {
      const target = Math.max(0, Math.min(qs.length - 1, to));
      const leaving = qs[idxRef.current];
      timeBefore.current[leaving.qid] = spent(leaving.qid);
      enteredAt.current = Date.now();
      setAns((prev) => {
        const cur = prev[leaving.qid] ?? blank();
        const next = { ...cur, visited: true, timeMs: timeBefore.current[leaving.qid] };
        queue(leaving.qid, next);
        return { ...prev, [leaving.qid]: next };
      });
      setIdx(target);
    },
    [qs, queue, spent],
  );

  // mark the first question visited
  useEffect(() => {
    const first = qs[0];
    if (first && !view.answers[first.qid]?.visited) write(first.qid, {}, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // visiting a question for the first time
    if (q && !(ans[q.qid]?.visited)) write(q.qid, {}, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  // ---- clock ----
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    const sync = setInterval(() => void syncClock(), 60_000);
    const vis = () => document.visibilityState === "visible" && (void syncClock(), setNow(Date.now()));
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      clearInterval(sync);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [syncClock]);

  const submit = useCallback(
    async (auto = false) => {
      if (submitting) return;
      setSubmitting(true);
      setErr("");
      try {
        // bank the time on the current question, send everything, then ask the server to score
        const cur = qs[idxRef.current];
        timeBefore.current[cur.qid] = spent(cur.qid);
        queue(cur.qid, { ...(ans[cur.qid] ?? blank()), visited: true, timeMs: timeBefore.current[cur.qid] });
        if (!auto) await drain();
        const res = await fetch(`/api/sittings/${view._id}/submit`, { method: "POST" });
        if (!res.ok) throw new Error(`Submit failed (${res.status})`);
        await reload();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Submit failed");
        setSubmitting(false);
        autoSubmitted.current = false;
      }
    },
    [ans, drain, qs, queue, reload, spent, submitting, view._id],
  );

  useEffect(() => {
    if (remaining <= 0 && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void submit(true);
    }
  }, [remaining, submit]);

  // ---- warm any crops that are not cached yet (resume on another device or after clearing storage) ----
  useEffect(() => {
    void prepareCrops(qs.map((x) => ({ paperId: x.paperId, questionId: x.qid, regions: x.regions }))).then(() => setLinkTick((t) => t + 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- answering ----
  const rec = ans[q.qid] ?? blank();
  const setMcq = (o: string) => write(q.qid, { response: rec.response === o ? null : o });
  const toggleMsq = (o: string) => {
    const cur = Array.isArray(rec.response) ? rec.response : [];
    const next = cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o].sort();
    write(q.qid, { response: next.length ? next : null });
  };
  const setNat = (text: string) => write(q.qid, { response: /^-?\d*\.?\d*$/.test(text) && text !== "" ? text : text === "" ? null : (rec.response as string | null) });
  const clear = () => write(q.qid, { response: null });
  const saveNext = () => go(idx + 1);
  const markNext = () => {
    write(q.qid, { marked: true });
    go(idx + 1);
  };

  const counts = useMemo(() => {
    const c: Record<PaletteState, number> = { unvisited: 0, unanswered: 0, answered: 0, marked: 0, "answered-marked": 0 };
    for (const x of qs) c[stateOf(x.type, ans[x.qid])]++;
    return c;
  }, [qs, ans]);

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.ctrlKey || e.metaKey || e.altKey || confirm) return;
      const k = e.key.toLowerCase();
      if (q.type !== "NAT" && ["a", "b", "c", "d"].includes(k)) return q.type === "MCQ" ? setMcq(k.toUpperCase()) : toggleMsq(k.toUpperCase());
      if (q.type !== "NAT" && ["1", "2", "3", "4"].includes(k)) return q.type === "MCQ" ? setMcq(OPTS[Number(k) - 1]) : toggleMsq(OPTS[Number(k) - 1]);
      if (e.key === "Enter" || k === "s") return e.preventDefault(), saveNext();
      if (k === "m") return markNext();
      if (k === "x") return clear();
      if (k === "n" || e.key === "ArrowRight") return go(idx + 1);
      if (k === "p" || e.key === "ArrowLeft") return go(idx - 1);
      // preventDefault so the key is not also typed into the panel that is about to take focus
      if (k === "k") return e.preventDefault(), setCalc((v) => !v);
      if (k === "r") return e.preventDefault(), setPad((v) => !v);
      if (k === "?") return setShowPalette((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---- UI ----
  const low = remaining < 10 * 60_000;
  const answeredCount = counts.answered + counts["answered-marked"];
  const natValue = typeof rec.response === "string" ? rec.response : "";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-3 py-2" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <strong className="text-sm">{view.title}</strong>
        <span className="font-mono text-lg font-semibold" style={{ color: low ? "#c0392b" : undefined }} role="timer" aria-label="Time left">
          {formatClock(remaining)}
        </span>
        <span className="muted text-xs" role="status" aria-live="polite">
          {status === "saved" ? "Saved" : status === "saving" ? "Saving…" : status === "offline" ? "Offline: answers are kept and will be sent when you reconnect" : "Could not save; retrying"}
        </span>
        <span className="ml-auto flex items-center gap-2">
          <button className="rounded border px-2 py-1 text-sm" style={{ borderColor: "var(--border)" }} onClick={() => setCalc((v) => !v)} aria-pressed={calc}>
            Calculator (K)
          </button>
          <button className="rounded border px-2 py-1 text-sm" style={{ borderColor: "var(--border)" }} onClick={() => setPad((v) => !v)} aria-pressed={pad}>
            Scratchpad (R)
          </button>
          <button className="rounded border px-2 py-1 text-sm lg:hidden" style={{ borderColor: "var(--border)" }} onClick={() => setShowPalette((v) => !v)} aria-expanded={showPalette}>
            Palette
          </button>
          <button className="btn !px-3 !py-1" onClick={() => setConfirm(true)} disabled={submitting}>
            Submit
          </button>
        </span>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-4 p-3 lg:grid-cols-[1fr_16rem]">
        <section aria-label={`Question ${idx + 1}`} className="min-w-0 space-y-3">
          <MissingPapers paperIds={[...new Set(qs.map((x) => x.paperId))]} refreshKey={linkTick} onLinked={() => setLinkTick((t) => t + 1)} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <strong>
              Question {idx + 1} of {qs.length}
            </strong>
            <span className="muted">
              {q.type} · {q.marks} mark{q.marks > 1 ? "s" : ""}
              {q.type === "MCQ" ? ` · wrong answer costs ${q.marks === 1 ? "1/3" : "2/3"}` : q.type === "MSQ" ? " · no negative marking, all options must be right" : " · no negative marking"}
            </span>
          </div>
          <QuestionImage key={`${q.qid}-${linkTick}`} paperId={q.paperId} questionId={q.qid} regions={q.regions} className="max-h-[62vh] w-full overflow-auto border bg-white object-contain object-top" />

          <div role="group" aria-label="Your answer" className="space-y-2">
            {q.type === "NAT" ? (
              <div className="flex flex-wrap items-start gap-3">
                <div className="space-y-1">
                  <label className="text-sm" htmlFor="nat">
                    Enter your answer
                  </label>
                  <input
                    id="nat"
                    inputMode="decimal"
                    autoComplete="off"
                    value={natValue}
                    onChange={(e) => setNat(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") (e.preventDefault(), saveNext());
                    }}
                    className="w-48 rounded border px-3 py-2 font-mono text-lg"
                    style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                  />
                </div>
                <div className="grid grid-cols-4 gap-1" aria-label="Keypad">
                  {["7", "8", "9", "⌫", "4", "5", "6", "C", "1", "2", "3", "-", "0", ".", ""].map((k, i) =>
                    k === "" ? (
                      <span key={i} />
                    ) : (
                      <button
                        key={k}
                        className="h-9 w-10 rounded border"
                        style={{ borderColor: "var(--border)" }}
                        aria-label={k === "⌫" ? "Backspace" : k === "C" ? "Clear" : k}
                        onClick={() => (k === "⌫" ? setNat(natValue.slice(0, -1)) : k === "C" ? clear() : setNat(natValue + k))}
                      >
                        {k}
                      </button>
                    ),
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {OPTS.map((o, i) => {
                  const on = q.type === "MCQ" ? rec.response === o : Array.isArray(rec.response) && rec.response.includes(o);
                  return (
                    <button
                      key={o}
                      role={q.type === "MCQ" ? "radio" : "checkbox"}
                      aria-checked={on}
                      onClick={() => (q.type === "MCQ" ? setMcq(o) : toggleMsq(o))}
                      className="h-11 w-16 rounded border text-lg font-semibold"
                      style={{ borderColor: on ? "var(--accent)" : "var(--border)", background: on ? "var(--accent)" : "transparent", color: on ? "var(--accent-text)" : undefined }}
                      title={`Shortcut: ${o.toLowerCase()} or ${i + 1}`}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={saveNext}>
              Save &amp; Next (Enter)
            </button>
            <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)", color: "#7b3fc4" }} onClick={markNext}>
              Mark for Review &amp; Next (M)
            </button>
            <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)" }} onClick={clear}>
              Clear Response (X)
            </button>
            <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)" }} onClick={() => go(idx - 1)} disabled={idx === 0}>
              Previous (P)
            </button>
            {rec.marked && (
              <button className="rounded border px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }} onClick={() => write(q.qid, { marked: false })}>
                Remove review mark
              </button>
            )}
          </div>
          {err && (
            <p role="alert" style={{ color: "#c0392b" }} className="text-sm">
              {err}
            </p>
          )}
        </section>

        <aside className={`${showPalette ? "block" : "hidden"} space-y-3 lg:block`} aria-label="Question palette">
          <div className="card p-3">
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Questions">
              {qs.map((x, i) => {
                const st = stateOf(x.type, ans[x.qid]);
                const c = COLORS[st];
                return (
                  <button
                    key={x.qid}
                    onClick={() => go(i)}
                    aria-label={`Question ${i + 1}: ${c.label}`}
                    aria-current={i === idx}
                    className="relative h-9 rounded text-sm font-medium"
                    style={{ background: c.bg, color: c.fg, border: `${i === idx ? 2 : 1}px solid ${i === idx ? "var(--accent)" : (c.border ?? "transparent")}` }}
                  >
                    {i + 1}
                    {st === "answered-marked" && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-white" style={{ background: "#1e8e3e" }} />}
                  </button>
                );
              })}
            </div>
          </div>
          <ul className="card space-y-1 p-3 text-xs">
            {(Object.keys(COLORS) as PaletteState[]).map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className="inline-block h-4 w-6 rounded" style={{ background: COLORS[s].bg, border: `1px solid ${COLORS[s].border ?? "transparent"}` }} />
                {COLORS[s].label}: {counts[s]}
              </li>
            ))}
          </ul>
          <p className="muted text-xs">Keys: A–D or 1–4 answer, Enter save &amp; next, M mark, X clear, N/P move, K calculator, R scratchpad.</p>
        </aside>
      </div>

      {calc && <Calculator onClose={() => setCalc(false)} />}
      {pad && <Scratchpad sittingId={view._id} onClose={() => setPad(false)} />}

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Submit the sitting">
          <div className="card w-full max-w-sm space-y-3 p-4">
            <h2 className="font-semibold">Submit now?</h2>
            <ul className="text-sm">
              <li>Answered: {answeredCount}</li>
              <li>Not answered: {counts.unanswered + counts.marked + counts.unvisited}</li>
              <li>Marked for review: {counts.marked + counts["answered-marked"]}</li>
              <li>Time left: {formatClock(remaining)}</li>
            </ul>
            <p className="muted text-xs">You cannot change answers after submitting.</p>
            <div className="flex gap-2">
              <button className="btn" disabled={submitting} onClick={() => void submit()} autoFocus>
                {submitting ? "Submitting…" : "Submit"}
              </button>
              <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)" }} onClick={() => setConfirm(false)}>
                Keep going
              </button>
            </div>
          </div>
        </div>
      )}

      {submitting && remaining <= 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 text-white" role="alert">
          Time is up. Submitting…
        </div>
      )}
    </div>
  );
}
