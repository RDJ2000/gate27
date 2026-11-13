"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keyToText, parseTagCsv } from "@/core/csv";
import { needsReview } from "@/core/tagReview";
import { SUBJECTS, type TagOption } from "@/core/syllabus";
import { QuestionImage } from "@/components/QuestionImage";
import { TagPicker } from "@/components/TagPicker";
import { useQuestions } from "@/lib/useQuestions";

type Filter = "review" | "untagged" | "all";

export function TagClient({ paperId }: { paperId: string }) {
  const { paper, questions, setQuestions, error, loading } = useQuestions(paperId);
  const [filter, setFilter] = useState<Filter>("review");
  const [idx, setIdx] = useState(0);
  const [pick, setPick] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [csv, setCsv] = useState("");
  const [csvMsg, setCsvMsg] = useState<string[]>([]);
  const filePicker = useRef<HTMLInputElement>(null);
  // The queue is fixed while reviewing so a question does not jump away the moment you tag it.
  const [queue, setQueue] = useState<number[]>([]);

  const marked = useMemo(() => questions.filter((q) => q.regions.length > 0), [questions]);
  const byNumber = useMemo(() => new Map(questions.map((q) => [q.number, q])), [questions]);

  useEffect(() => {
    const list = marked.filter((q) => (filter === "all" ? true : filter === "untagged" ? !q.subject : needsReview(q))).map((q) => q.number);
    setQueue(list);
    setIdx(0);
    // rebuild only when the data first arrives or the filter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, loading]);

  const cur = byNumber.get(queue[idx] ?? -1);
  const reviewed = queue.filter((n) => byNumber.get(n)?.tagSource === "manual").length;

  const saveTag = useCallback(
    async (number: number, subject: string | null, topic: string | null) => {
      setErr("");
      try {
        const res = await fetch(`/api/papers/${encodeURIComponent(paperId)}/tags`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify([{ number, subject, topic }]) });
        if (!res.ok) throw new Error(`Save failed (${res.status})`);
        setQuestions((qs) => qs.map((q) => (q.number === number ? { ...q, subject, topic, tagSource: "manual" } : q)));
        setMsg(`Q${number}: ${subject ?? "no subject"}${topic ? ` · ${topic}` : ""}`);
        return true;
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Save failed");
        return false;
      }
    },
    [paperId, setQuestions],
  );

  const next = useCallback(() => setIdx((i) => Math.min(queue.length - 1, i + 1)), [queue.length]);
  const prev = useCallback(() => setIdx((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (pick || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.ctrlKey || e.metaKey || !cur) return;
      const k = e.key.toLowerCase();
      if (k === "/") return e.preventDefault(), setPick(true);
      if (e.key === "Enter") {
        e.preventDefault();
        if (!cur.subject) return setPick(true);
        return void saveTag(cur.number, cur.subject, cur.topic).then((ok) => ok && next()); // accept the suggestion as is
      }
      if (k === "n" || e.key === "ArrowRight") return next();
      if (k === "p" || e.key === "ArrowLeft") return prev();
      if (k === "k") return setShowKey((s) => !s);
      if (e.key === "Backspace") return e.preventDefault(), void saveTag(cur.number, null, null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cur, pick, next, prev, saveTag]);

  async function applyCsv(text: string) {
    const r = parseTagCsv(text);
    setCsvMsg(r.errors);
    if (!r.rows.length) return;
    const res = await fetch(`/api/papers/${encodeURIComponent(paperId)}/tags`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(r.rows) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setErr(j.error ?? `Import failed (${res.status})`);
    setQuestions((qs) => qs.map((q) => { const row = r.rows.find((x) => x.number === q.number); return row ? { ...q, subject: row.subject, topic: row.topic, tagSource: "manual" } : q; }));
    setMsg(`Tagged ${j.updated} question(s)${j.notFound?.length ? `; not marked or keyed yet: ${j.notFound.join(", ")}` : ""}.`);
  }

  if (error) return <main className="p-6" role="alert">{error}</main>;
  if (loading || !paper) return <main className="p-6 muted">Loading…</main>;

  const counts = {
    review: marked.filter(needsReview).length,
    untagged: marked.filter((q) => !q.subject).length,
    all: marked.length,
  };
  const subjectCount = new Map<string, number>();
  for (const q of marked) if (q.subject) subjectCount.set(q.subject, (subjectCount.get(q.subject) ?? 0) + 1);

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-xl font-semibold">{paper.title}: tag questions</h1>
        <Link href="/papers" className="muted text-sm underline">Papers</Link>
        <Link href={`/papers/${encodeURIComponent(paperId)}/keys`} className="muted text-sm underline">Answer keys</Link>
        <span className="muted ml-auto text-sm" role="status" aria-live="polite">{msg}</span>
      </header>

      <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Which questions">
        {(["review", "untagged", "all"] as const).map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)", background: filter === f ? "var(--accent)" : "transparent", color: filter === f ? "var(--accent-text)" : undefined }}>
            {f === "review" ? "Needs review" : f === "untagged" ? "Untagged" : "All"} ({counts[f]})
          </button>
        ))}
        <span className="muted">
          {queue.length ? `${Math.min(idx + 1, queue.length)} of ${queue.length}` : ""} · {reviewed} confirmed by you
        </span>
      </div>

      {queue.length === 0 ? (
        <div className="card p-4 text-sm">
          {marked.length === 0 ? "No marked questions in this paper yet. Mark them (or import extracted data) first." : filter === "review" ? "Nothing needs review. Every question has a topic you confirmed or a confident suggestion." : "No questions in this view."}
        </div>
      ) : cur ? (
        <section className="space-y-3" aria-label="Current question">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <strong>Q{cur.number}{cur.label ? ` (${cur.label})` : ""}</strong>
            <span className="muted">{cur.type} · {cur.marks} mark{cur.marks > 1 ? "s" : ""} · {cur.section}</span>
            <span className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)" }}>
              {cur.subject ? `${cur.subject}${cur.topic ? ` · ${cur.topic}` : " · (no topic)"}` : "untagged"}
            </span>
            <span className="muted text-xs">
              {cur.tagSource === "manual" ? "confirmed by you" : cur.tagConfidence !== undefined ? `suggested, confidence ${Math.round(cur.tagConfidence * 100)}%` : cur.subject ? "suggested" : ""}
            </span>
            {cur.inSyllabus2027 === false && <span style={{ color: "var(--fixed)" }}>out of 2027 syllabus</span>}
            <button className="underline" onClick={() => setShowKey((s) => !s)}>{showKey ? `Key: ${keyToText(cur.key) || "none"}` : "Show key (K)"}</button>
          </div>
          <QuestionImage paperId={paperId} questionId={cur._id} regions={cur.regions} className="max-h-[65vh] w-full border bg-white object-contain" />
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn" onClick={() => setPick(true)}>Subject / topic (/)</button>
            {cur.subject && <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)" }} onClick={() => void saveTag(cur.number, cur.subject, cur.topic).then((ok) => ok && next())}>Accept and next (Enter)</button>}
            <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)" }} onClick={prev} disabled={idx === 0}>Previous (P)</button>
            <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)" }} onClick={next} disabled={idx >= queue.length - 1}>Skip (N)</button>
          </div>
          {err && <p role="alert" style={{ color: "#c0392b" }} className="text-sm">{err}</p>}
        </section>
      ) : null}

      <section className="card space-y-2 p-3" aria-label="Topic by question number CSV">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <strong>Bulk tag from CSV</strong>
          <span className="muted">columns: question number, subject, topic. Question numbers can be 7, GA 4 or CS 12.</span>
          <input ref={filePicker} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) await applyCsv(await f.text()); }} />
          <button className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)" }} onClick={() => filePicker.current?.click()}>Choose file…</button>
        </div>
        <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={3} placeholder={"11,Networks,TCP\n12,Operating system,Deadlock"} aria-label="Paste tag CSV" className="w-full rounded border p-2 font-mono text-xs" style={{ borderColor: "var(--border)", background: "var(--bg)" }} />
        <button className="rounded border px-2 py-0.5 text-sm" style={{ borderColor: "var(--border)" }} disabled={!csv.trim()} onClick={() => void applyCsv(csv)}>Apply pasted CSV</button>
        {csvMsg.length > 0 && (
          <ul className="text-xs" style={{ color: "#c0392b" }} role="alert">
            {csvMsg.slice(0, 8).map((m, i) => <li key={i}>{m}</li>)}
            {csvMsg.length > 8 && <li>…and {csvMsg.length - 8} more</li>}
          </ul>
        )}
      </section>

      <section aria-label="Subjects in this paper" className="muted text-xs">
        {SUBJECTS.map((s) => `${s.name} ${subjectCount.get(s.name) ?? 0}`).join(" · ")}
      </section>

      {pick && cur && (
        <TagPicker
          onClose={() => setPick(false)}
          onPick={(o: TagOption) => {
            setPick(false);
            void saveTag(cur.number, o.subject, o.topic).then((ok) => ok && next());
          }}
        />
      )}
    </main>
  );
}
