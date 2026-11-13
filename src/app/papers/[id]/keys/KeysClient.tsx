"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { keyToText, parseKeyCsv } from "@/core/csv";
import { parseKeyCell } from "@/core/keyparse";
import { defaultsFor, type QType, type Section } from "@/core/papers";
import { QuestionImage } from "@/components/QuestionImage";
import { useQuestions } from "@/lib/useQuestions";

interface Row {
  number: number;
  type: QType;
  marks: number;
  section: Section;
  keyText: string;
  typeTouched: boolean;
}

const inferType = (text: string): QType | null => {
  const t = text.trim();
  if (!t || /^mta$/i.test(t)) return null;
  if (/[0-9]/.test(t)) return "NAT";
  const letters = t.toUpperCase().match(/[A-D]/g) ?? [];
  return new Set(letters).size > 1 ? "MSQ" : "MCQ";
};

export function KeysClient({ paperId }: { paperId: string }) {
  const { paper, questions, error, loading, reload } = useQuestions(paperId);
  const [edits, setEdits] = useState<Record<number, Row>>({});
  const [focus, setFocus] = useState(1);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [csv, setCsv] = useState("");
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const inputs = useRef<Record<number, HTMLInputElement | null>>({});
  const filePicker = useRef<HTMLInputElement>(null);

  const max = paper?.kind === "custom" ? Math.max(10, ...questions.map((q) => q.number)) + 5 : 65;
  const byNumber = useMemo(() => new Map(questions.map((q) => [q.number, q])), [questions]);

  const baseRow = (n: number): Row => {
    const q = byNumber.get(n);
    if (q) return { number: n, type: q.type, marks: q.marks, section: q.section, keyText: keyToText(q.key), typeTouched: true };
    const d = paper?.kind === "official" && n <= 65 ? defaultsFor(paper.format, n) : { section: "CS" as Section, marks: 1 };
    return { number: n, type: "MCQ", marks: d.marks, section: d.section, keyText: "", typeTouched: false };
  };
  const rowOf = (n: number) => edits[n] ?? baseRow(n);
  const isDirty = (n: number) => !!edits[n] && JSON.stringify({ ...edits[n], typeTouched: 0 }) !== JSON.stringify({ ...baseRow(n), typeTouched: 0 });

  const update = (n: number, patch: Partial<Row>) => setEdits((e) => ({ ...e, [n]: { ...(e[n] ?? baseRow(n)), ...patch } }));

  const status = (r: Row): "empty" | "ok" | "bad" => {
    if (!r.keyText.trim()) return "empty";
    return parseKeyCell(r.type, r.keyText) ? "ok" : "bad";
  };

  const rows = Array.from({ length: max }, (_, i) => rowOf(i + 1));
  const dirty = rows.filter((r) => isDirty(r.number));
  const bad = dirty.filter((r) => status(r) === "bad");
  const keyed = rows.filter((r) => status(r) === "ok").length;
  const totalMarks = rows.reduce((s, r) => s + r.marks, 0);
  const gaMarks = rows.filter((r) => r.section === "GA").reduce((s, r) => s + r.marks, 0);

  async function save() {
    if (bad.length) return setErr(`Fix ${bad.length} unreadable key(s) first: ${bad.slice(0, 5).map((r) => `Q${r.number}`).join(", ")}`);
    const send = dirty.filter((r) => status(r) === "ok");
    if (!send.length) return setMsg("Nothing to save.");
    setSaving(true);
    setErr("");
    try {
      const body = send.map((r) => ({ number: r.number, key: parseKeyCell(r.type, r.keyText)!, type: r.type, marks: r.marks, section: r.section }));
      const res = await fetch(`/api/papers/${encodeURIComponent(paperId)}/keys`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Save failed (${res.status})`);
      setEdits({});
      await reload();
      setMsg(`Saved ${j.saved} key(s)${j.created ? `, ${j.created} for questions not marked yet` : ""}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function loadCsv(text: string) {
    const r = parseKeyCsv(text);
    setCsvErrors(r.errors);
    if (!r.rows.length) return setMsg("");
    setEdits((e) => {
      const next = { ...e };
      for (const row of r.rows) {
        const base = next[row.number] ?? baseRow(row.number);
        next[row.number] = { ...base, type: row.type, keyText: keyToText(row.key), typeTouched: true, ...(row.marks ? { marks: row.marks } : {}), ...(row.section ? { section: row.section } : {}) };
      }
      return next;
    });
    setMsg(`Loaded ${r.rows.length} key(s) from the CSV. Review, then press Save.`);
  }

  if (error) return <main className="p-6" role="alert">{error}</main>;
  if (loading || !paper) return <main className="p-6 muted">Loading…</main>;

  const fq = byNumber.get(focus);

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-xl font-semibold">{paper.title}: answer keys</h1>
        <Link href="/papers" className="muted text-sm underline">Papers</Link>
        <Link href={`/papers/${encodeURIComponent(paperId)}/tag`} className="muted text-sm underline">Tag questions</Link>
        <span className="muted ml-auto text-sm" role="status" aria-live="polite">{saving ? "Saving…" : msg}</span>
      </header>

      <p className="muted text-sm">
        Type the key: <code>A</code>, <code>A;C</code> (MSQ, or an MCQ that accepts several), <code>2.5 to 3</code> (NAT range), or <code>MTA</code>.
        Enter moves to the next row. {paper.kind === "official" && (
          <>Keyed {keyed}/65 · marks {totalMarks} (should be 100) · GA marks {gaMarks} (should be 15).</>
        )}
      </p>

      <section className="card space-y-2 p-3" aria-label="Import a key CSV">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <strong>CSV import</strong>
          <span className="muted">columns: question number, type, answer or range, marks (section optional)</span>
          <input ref={filePicker} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) loadCsv(await f.text()); }} />
          <button className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)" }} onClick={() => filePicker.current?.click()}>Choose file…</button>
        </div>
        <textarea
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          rows={3}
          placeholder={"1,MCQ,A,1\n40,NAT,0.37 to 0.38,2"}
          aria-label="Paste CSV"
          className="w-full rounded border p-2 font-mono text-xs"
          style={{ borderColor: "var(--border)", background: "var(--bg)" }}
        />
        <button className="rounded border px-2 py-0.5 text-sm" style={{ borderColor: "var(--border)" }} disabled={!csv.trim()} onClick={() => loadCsv(csv)}>Load pasted CSV</button>
        {csvErrors.length > 0 && (
          <ul className="text-xs" style={{ color: "#c0392b" }} role="alert">
            {csvErrors.slice(0, 8).map((m, i) => <li key={i}>{m}</li>)}
            {csvErrors.length > 8 && <li>…and {csvErrors.length - 8} more</li>}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="muted text-left text-xs">
                <th className="py-1 pr-2">Q</th><th className="pr-2">Type</th><th className="pr-2">Marks</th><th className="pr-2">Sec</th><th className="pr-2">Key</th><th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const st = status(r);
                const q = byNumber.get(r.number);
                return (
                  <tr key={r.number} style={focus === r.number ? { background: "var(--today)" } : undefined}>
                    <td className="py-0.5 pr-2 font-mono">
                      {r.number}
                      {q?.label ? <span className="muted ml-1 text-xs">{q.label}</span> : null}
                    </td>
                    <td className="pr-2">
                      <select aria-label={`Type for Q${r.number}`} value={r.type} onChange={(e) => update(r.number, { type: e.target.value as QType, typeTouched: true })} className="rounded border px-1" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                        <option>MCQ</option><option>MSQ</option><option>NAT</option>
                      </select>
                    </td>
                    <td className="pr-2">
                      <select aria-label={`Marks for Q${r.number}`} value={r.marks} onChange={(e) => update(r.number, { marks: Number(e.target.value) })} className="rounded border px-1" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                        {[1, 2, 3, 4].map((m) => <option key={m}>{m}</option>)}
                      </select>
                    </td>
                    <td className="pr-2">
                      <select aria-label={`Section for Q${r.number}`} value={r.section} onChange={(e) => update(r.number, { section: e.target.value as Section })} className="rounded border px-1" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
                        <option>GA</option><option>CS</option>
                      </select>
                    </td>
                    <td className="pr-2">
                      <input
                        ref={(el) => { inputs.current[r.number] = el; }}
                        aria-label={`Key for Q${r.number}`}
                        aria-invalid={st === "bad"}
                        value={r.keyText}
                        onFocus={() => setFocus(r.number)}
                        onChange={(e) => {
                          const text = e.target.value;
                          const inferred = !r.typeTouched ? inferType(text) : null;
                          update(r.number, { keyText: text, ...(inferred ? { type: inferred } : {}) });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); inputs.current[r.number + 1]?.focus(); }
                          if (e.key === "ArrowUp") { e.preventDefault(); inputs.current[r.number - 1]?.focus(); }
                        }}
                        className="w-40 rounded border px-2 py-0.5 font-mono"
                        style={{ borderColor: st === "bad" ? "#c0392b" : "var(--border)", background: "var(--bg)" }}
                      />
                    </td>
                    <td className="text-xs" aria-hidden>
                      {st === "ok" ? <span style={{ color: "#1e8e3e" }}>✓</span> : st === "bad" ? <span style={{ color: "#c0392b" }}>?</span> : ""}
                      {isDirty(r.number) && <span className="muted ml-1">edited</span>}
                      {q && !q.regions.length && <span className="muted ml-1">not marked</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <aside className="lg:sticky lg:top-4 lg:self-start" aria-label="Question preview">
          <div className="muted mb-1 text-xs">Q{focus} from your PDF</div>
          {fq?.regions.length ? (
            <QuestionImage paperId={paperId} questionId={fq._id} regions={fq.regions} className="max-h-[70vh] w-full border bg-white object-contain" />
          ) : (
            <div className="card p-3 text-sm muted">This question is not marked yet, so there is no preview.</div>
          )}
        </aside>
      </div>

      <div className="sticky bottom-0 flex items-center gap-3 border-t py-2" style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
        <button className="btn" onClick={() => void save()} disabled={saving || dirty.length === 0}>
          Save {dirty.length ? `${dirty.length} change${dirty.length > 1 ? "s" : ""}` : ""}
        </button>
        {dirty.length > 0 && <button className="underline text-sm" onClick={() => setEdits({})}>Discard</button>}
        {err && <span role="alert" className="text-sm" style={{ color: "#c0392b" }}>{err}</span>}
      </div>
    </main>
  );
}
