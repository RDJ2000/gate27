"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { defaultsFor, type PaperFormat, type QType, type Section } from "@/core/papers";
import { normalizeRegion, type Region } from "@/core/regions";
import { suggestQuestions } from "@/core/suggest";
import { inSyllabus2027, type TagOption } from "@/core/syllabus";
import { PageView, type Box, type Ghost } from "@/components/PageView";
import { TagPicker } from "@/components/TagPicker";
import { localDb, type PdfRec } from "@/lib/local/db";
import { analyzeFile, commitLink } from "@/lib/local/link";
import { canvasToBlob, extractPageTexts, openPdf, pageSizes, renderRegions } from "@/lib/local/pdf";

interface Paper {
  _id: string;
  kind: "official" | "custom";
  title: string;
  format: PaperFormat;
  sha256: string | null;
}
interface QDoc {
  number: number;
  section: Section;
  marks: number;
  type: QType;
  regions: Region[];
  label?: string;
  subject?: string | null;
  topic?: string | null;
  tagSource?: "auto" | "manual";
}
interface Draft {
  regions: Region[];
  type: QType;
  marks: number;
  section: Section;
  subject: string | null;
  topic: string | null;
  tagSource: "auto" | "manual" | undefined;
  fromSuggestion: boolean;
}

const KEYS = [
  ["Enter", "confirm and go to next"],
  ["Shift+Enter", "confirm and stay"],
  ["N / P", "next / previous question"],
  ["Drag", "draw a region (adds a second region if one exists)"],
  ["Tab", "select next region"],
  ["X or Delete", "remove selected region"],
  ["Arrows", "nudge region (Shift = bigger)"],
  ["Alt+Arrows", "resize region"],
  ["M / S / T", "type: MCQ / MSQ / NAT"],
  ["1 / 2", "marks"],
  ["G / C", "section: GA / CS"],
  ["/", "subject and topic"],
  ["Backspace", "reset to the suggestion"],
  ["D", "delete this question"],
] as const;

function draftFor(paper: Paper, n: number, saved: QDoc | undefined, suggestion: Region[] | undefined): Draft {
  if (saved) {
    return { regions: saved.regions, type: saved.type, marks: saved.marks, section: saved.section, subject: saved.subject ?? null, topic: saved.topic ?? null, tagSource: saved.tagSource, fromSuggestion: false };
  }
  const d = paper.kind === "official" && n >= 1 && n <= 65 ? defaultsFor(paper.format, n) : { section: "CS" as Section, marks: 1 as const };
  return { regions: suggestion ?? [], type: "MCQ", marks: d.marks, section: d.section, subject: d.section === "GA" ? "Aptitude" : null, topic: null, tagSource: undefined, fromSuggestion: !!suggestion };
}

export function MarkClient({ paperId }: { paperId: string }) {
  const [paper, setPaper] = useState<Paper | null>(null);
  const [pdf, setPdf] = useState<PdfRec | null | undefined>(undefined);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [aspects, setAspects] = useState<number[]>([]);
  const [saved, setSaved] = useState<Map<number, QDoc>>(new Map());
  const [suggest, setSuggest] = useState<Map<number, Region[]>>(new Map());
  const [cur, setCur] = useState(1);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [active, setActive] = useState(0);
  const [pickTag, setPickTag] = useState(false);
  const [help, setHelp] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const pageEls = useRef<Record<number, HTMLDivElement | null>>({});
  const initDone = useRef(false);

  const max = paper?.kind === "custom" ? 200 : 65;

  // ---- load paper, local PDF, saved questions ----
  const load = useCallback(async () => {
    const [pr, qr, rec] = await Promise.all([fetch("/api/papers"), fetch(`/api/papers/${encodeURIComponent(paperId)}/questions`), localDb().pdfs.get(paperId)]);
    if (!pr.ok || !qr.ok) throw new Error("Could not load the paper from the server");
    const p = ((await pr.json()).papers as Paper[]).find((x) => x._id === paperId);
    if (!p) throw new Error("Unknown paper");
    setPaper(p);
    const qs = (await qr.json()).questions as QDoc[];
    setSaved(new Map(qs.filter((q) => q.regions?.length).map((q) => [q.number, q])));
    setPdf(rec ?? null);
    return { p, qs, rec };
  }, [paperId]);

  useEffect(() => {
    let dead = false;
    let opened: PDFDocumentProxy | null = null;
    load()
      .then(async ({ p, rec, qs }) => {
        if (dead || !rec) return;
        opened = await openPdf(rec.blob);
        const sizes = await pageSizes(opened);
        if (dead) return;
        setAspects(sizes.map((s) => s.width / s.height));
        setDoc(opened);
        const done = new Set(qs.filter((q) => q.regions?.length).map((q) => q.number));
        let first = 1;
        const limit = p.kind === "custom" ? 200 : 65;
        while (done.has(first)) first++;
        setCur(first > limit ? 1 : first); // everything saved: start from the top
        initDone.current = true;
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load"));
    return () => {
      dead = true;
      void opened?.loadingTask.destroy();
    };
  }, [load]);

  // ---- boundary suggestions (text layer, in the browser only) ----
  const runSuggest = useCallback(async () => {
    if (!doc || !paper) return;
    setScanning(true);
    try {
      const found = suggestQuestions(await extractPageTexts(doc), paper.format);
      setSuggest(new Map(found.map((s) => [s.number, s.regions])));
      setMsg(found.length ? `Suggested boundaries for ${found.length} questions.` : "No Q.n labels found in the text layer. Draw regions by hand.");
    } finally {
      setScanning(false);
    }
  }, [doc, paper]);

  useEffect(() => {
    if (doc && paper && saved.size < 3 && suggest.size === 0 && !scanning) void runSuggest();
    // run once when the document opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, paper]);

  // ---- draft for the current question ----
  useEffect(() => {
    if (!paper || !doc) return;
    setDraft(draftFor(paper, cur, saved.get(cur), suggest.get(cur)));
    setActive(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, paper, doc, suggest]);

  const scrollToRegion = useCallback((r: Region | undefined) => {
    if (!r) return;
    const el = pageEls.current[r.page];
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + r.y * el.clientHeight - 190, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (draft?.regions[0]) scrollToRegion(draft.regions[0]);
    // only when the question changes, not on every nudge
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, doc]);

  // ---- stitched preview ----
  useEffect(() => {
    if (!doc || !draft?.regions.length) return setPreview(null);
    let dead = false;
    const t = setTimeout(async () => {
      try {
        const c = await renderRegions(doc, draft.regions, 1);
        const url = URL.createObjectURL(await canvasToBlob(c));
        if (dead) return URL.revokeObjectURL(url);
        setPreview((old) => (old && URL.revokeObjectURL(old), url));
      } catch {
        /* preview is best effort */
      }
    }, 150);
    return () => {
      dead = true;
      clearTimeout(t);
    };
  }, [doc, draft?.regions]);

  // ---- actions ----
  const patch = useCallback((p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p, fromSuggestion: false } : d)), []);

  const setRegion = useCallback((idx: number, r: Region) => setDraft((d) => (d ? { ...d, fromSuggestion: false, regions: d.regions.map((x, i) => (i === idx ? normalizeRegion(r) : x)) } : d)), []);

  const save = useCallback(
    async (advance: boolean) => {
      if (!paper || !draft) return;
      if (!draft.regions.length) return setErr("Draw at least one region first.");
      setSaving(true);
      setErr("");
      try {
        const body = {
          section: draft.section,
          marks: draft.marks,
          type: draft.type,
          regions: draft.regions,
          subject: draft.subject,
          topic: draft.topic,
          ...(draft.subject ? { tagSource: draft.tagSource ?? "manual" } : {}),
          ...(paper.kind === "official" ? (() => { const l = defaultsFor(paper.format, cur).label; return l ? { label: l } : {}; })() : {}),
        };
        const res = await fetch(`/api/papers/${encodeURIComponent(paperId)}/questions/${cur}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error(`Save failed (${res.status}). Not advancing.`);
        setSaved((m) => new Map(m).set(cur, { number: cur, ...body, regions: draft.regions } as QDoc));
        setMsg(`Q${cur} saved`);
        if (advance && cur < max) setCur(cur + 1);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Save failed");
      } finally {
        setSaving(false);
      }
    },
    [paper, draft, cur, max, paperId],
  );

  const removeQuestion = useCallback(async () => {
    if (!saved.has(cur) || !confirm(`Delete saved question ${cur}? Its key and tags are removed too.`)) return;
    const res = await fetch(`/api/papers/${encodeURIComponent(paperId)}/questions/${cur}`, { method: "DELETE" });
    if (res.ok) {
      setSaved((m) => (m.delete(cur), new Map(m)));
      setDraft(draftFor(paper!, cur, undefined, suggest.get(cur)));
      setMsg(`Q${cur} deleted`);
    } else setErr("Delete failed");
  }, [saved, cur, paperId, paper, suggest]);

  const acceptAll = useCallback(async () => {
    if (!paper) return;
    const todo = [...suggest.entries()].filter(([n]) => !saved.has(n) && n <= max);
    if (!todo.length) return setMsg("Nothing to accept: every suggestion is already saved.");
    if (!confirm(`Save ${todo.length} suggested questions with default type, marks and section? You can adjust any of them afterwards.`)) return;
    setSaving(true);
    try {
      for (let i = 0; i < todo.length; i += 100) {
        const chunk = todo.slice(i, i + 100).map(([number, regions]) => {
          const d = draftFor(paper, number, undefined, regions);
          const label = paper.kind === "official" ? defaultsFor(paper.format, number).label : undefined;
          return { number, section: d.section, marks: d.marks, type: d.type, regions, ...(label ? { label } : {}), ...(d.subject ? { subject: d.subject } : {}) };
        });
        const res = await fetch(`/api/papers/${encodeURIComponent(paperId)}/questions`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(chunk) });
        if (!res.ok) throw new Error(`Batch save failed (${res.status})`);
      }
      await load();
      setMsg(`Accepted ${todo.length} suggestions. Step through them with N/P and fix type, marks and tags.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Batch save failed");
    } finally {
      setSaving(false);
    }
  }, [paper, suggest, saved, max, paperId, load]);

  const pickedTag = useCallback((o: TagOption) => {
    patch({ subject: o.subject, topic: o.topic, tagSource: "manual" });
    setPickTag(false);
  }, [patch]);

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (pickTag || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.ctrlKey || e.metaKey) return;
      const key = e.key;
      const step = e.shiftKey ? 0.01 : 0.002;
      const r = draft?.regions[active];
      const nudge = (dx: number, dy: number) => {
        if (!r) return;
        e.preventDefault();
        if (e.altKey) setRegion(active, { ...r, w: Math.max(0.01, r.w + dx), h: Math.max(0.01, r.h + dy) });
        else setRegion(active, { ...r, x: r.x + dx, y: r.y + dy });
      };
      if (key === "Enter") return e.preventDefault(), void save(!e.shiftKey);
      if (key === "ArrowLeft") return nudge(-step, 0);
      if (key === "ArrowRight") return nudge(step, 0);
      if (key === "ArrowUp") return nudge(0, -step);
      if (key === "ArrowDown") return nudge(0, step);
      if (key === "Tab" && draft && draft.regions.length > 1) return e.preventDefault(), setActive((a) => (a + 1) % draft.regions.length);
      if (key === "Delete" || key.toLowerCase() === "x") return void (draft && draft.regions.length && (patch({ regions: draft.regions.filter((_, i) => i !== active) }), setActive(0)));
      if (key === "Backspace") return e.preventDefault(), void (paper && setDraft(draftFor(paper, cur, undefined, suggest.get(cur))));
      const k = key.toLowerCase();
      if (k === "n") return setCur((c) => Math.min(max, c + 1));
      if (k === "p") return setCur((c) => Math.max(1, c - 1));
      if (k === "m") return patch({ type: "MCQ" });
      if (k === "s") return patch({ type: "MSQ" });
      if (k === "t") return patch({ type: "NAT" });
      if (k === "1" || k === "2") return patch({ marks: Number(k) });
      if (k === "g") return patch({ section: "GA", subject: draft?.subject ?? "Aptitude" });
      if (k === "c") return patch({ section: "CS" });
      if (k === "/") return e.preventDefault(), setPickTag(true);
      if (k === "d") return void removeQuestion();
      if (k === "?") return setHelp((h) => !h);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draft, active, cur, max, pickTag, paper, suggest, save, patch, setRegion, removeQuestion]);

  // ---- per-page props ----
  const boxesByPage = useMemo(() => {
    const m = new Map<number, Box[]>();
    draft?.regions.forEach((region, idx) => m.set(region.page, [...(m.get(region.page) ?? []), { idx, region }]));
    return m;
  }, [draft?.regions]);
  const ghostsByPage = useMemo(() => {
    const m = new Map<number, Ghost[]>();
    for (const [number, q] of saved) {
      if (number === cur) continue;
      for (const region of q.regions) m.set(region.page, [...(m.get(region.page) ?? []), { number, region }]);
    }
    return m;
  }, [saved, cur]);

  // ---- link prompt when the PDF is not on this device ----
  if (err && !paper) return <main className="p-6" role="alert">{err}</main>;
  if (!paper || pdf === undefined) return <main className="p-6 muted">Loading…</main>;
  if (pdf === null) {
    return (
      <main className="mx-auto max-w-md space-y-3 px-4 py-10">
        <h1 className="text-lg font-semibold">{paper.title} is not linked on this device</h1>
        <p className="muted text-sm">Choose the PDF to mark it. It stays in this browser.</p>
        <input
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Choose the PDF"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const a = await analyzeFile(f, [{ _id: paper._id, sha256: paper.sha256 }]);
            if (a.error) return setErr(a.error);
            await commitLink(a, paper._id);
            window.location.reload();
          }}
        />
        {err && <p role="alert" style={{ color: "#c0392b" }}>{err}</p>}
        <Link className="underline" href="/papers">Back to papers</Link>
      </main>
    );
  }

  const chipMax = paper.kind === "official" ? 65 : Math.min(200, Math.max(10, ...[...saved.keys()]) + 5);
  const label = paper.kind === "official" ? defaultsFor(paper.format, Math.min(cur, 65)).label : undefined;
  const syl = draft ? inSyllabus2027(draft.subject, draft.topic) : true;

  return (
    <div>
      <div className="sticky top-0 z-30 border-b px-3 py-2" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Link href="/papers" className="underline">
            Papers
          </Link>
          <strong>{paper.title}</strong>
          <span className="muted">
            {saved.size} saved · {suggest.size} suggested
          </span>
          <button className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)" }} onClick={() => void runSuggest()} disabled={scanning}>
            {scanning ? "Scanning…" : "Suggest boundaries"}
          </button>
          <button className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)" }} onClick={() => void acceptAll()} disabled={saving || suggest.size === 0}>
            Accept all suggestions
          </button>
          <button className="underline" onClick={() => setHelp((h) => !h)} aria-expanded={help}>
            Keys (?)
          </button>
          <span role="status" aria-live="polite" className="muted ml-auto">
            {saving ? "Saving…" : msg}
          </span>
        </div>
        <div className="mx-auto mt-1 flex max-w-5xl flex-wrap gap-0.5" role="group" aria-label="Questions">
          {Array.from({ length: chipMax }, (_, i) => i + 1).map((n) => {
            const isSaved = saved.has(n);
            const isSug = suggest.has(n);
            return (
              <button
                key={n}
                onClick={() => setCur(n)}
                aria-label={`Question ${n}${isSaved ? " saved" : isSug ? " suggested" : ""}`}
                aria-current={n === cur}
                className="h-6 min-w-6 rounded px-1 text-[11px]"
                style={{
                  background: n === cur ? "var(--accent)" : isSaved ? "#1e8e3e" : "transparent",
                  color: n === cur ? "var(--accent-text)" : isSaved ? "#fff" : "var(--text)",
                  border: `1px solid ${isSug && !isSaved ? "#d99a00" : "var(--border)"}`,
                }}
              >
                {n}
              </button>
            );
          })}
        </div>
        {draft && (
          <div className="mx-auto mt-1 flex max-w-5xl flex-wrap items-center gap-2 text-sm">
            <strong>
              Q{cur}
              {label ? ` (${label})` : ""}
            </strong>
            {(["MCQ", "MSQ", "NAT"] as const).map((t) => (
              <button key={t} aria-pressed={draft.type === t} onClick={() => patch({ type: t })} className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)", background: draft.type === t ? "var(--accent)" : "transparent", color: draft.type === t ? "var(--accent-text)" : undefined }}>
                {t}
              </button>
            ))}
            {[1, 2].map((m) => (
              <button key={m} aria-pressed={draft.marks === m} onClick={() => patch({ marks: m })} className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)", background: draft.marks === m ? "var(--accent)" : "transparent", color: draft.marks === m ? "var(--accent-text)" : undefined }}>
                {m} mark{m > 1 ? "s" : ""}
              </button>
            ))}
            {(["GA", "CS"] as const).map((s) => (
              <button key={s} aria-pressed={draft.section === s} onClick={() => patch({ section: s })} className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)", background: draft.section === s ? "var(--accent)" : "transparent", color: draft.section === s ? "var(--accent-text)" : undefined }}>
                {s}
              </button>
            ))}
            <button className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border)" }} onClick={() => setPickTag(true)}>
              {draft.subject ? `${draft.subject}${draft.topic ? ` · ${draft.topic}` : ""}` : "Subject / topic (/)"}
            </button>
            {!syl && <span style={{ color: "var(--fixed)" }}>out of 2027 syllabus</span>}
            <span className="muted">
              {draft.regions.length} region{draft.regions.length === 1 ? "" : "s"}
              {draft.fromSuggestion && " (suggested)"}
            </span>
            <button className="btn !px-3 !py-1" onClick={() => void save(true)} disabled={saving || !draft.regions.length}>
              Confirm (Enter)
            </button>
          </div>
        )}
        {err && (
          <p role="alert" className="mx-auto max-w-5xl text-sm" style={{ color: "#c0392b" }}>
            {err}
          </p>
        )}
        {help && (
          <dl className="card mx-auto mt-2 grid max-w-5xl grid-cols-1 gap-x-6 gap-y-0.5 p-3 text-xs sm:grid-cols-2">
            {KEYS.map(([k, d]) => (
              <div key={k} className="flex gap-2">
                <dt className="w-24 shrink-0 font-mono font-semibold">{k}</dt>
                <dd className="muted">{d}</dd>
              </div>
            ))}
          </dl>
        )}
        {preview && (
          <details className="mx-auto mt-1 max-w-5xl text-xs" open>
            <summary className="muted cursor-pointer">Stitched preview ({draft?.regions.length} region{draft?.regions.length === 1 ? "" : "s"})</summary>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Preview of the question as it will appear in drills and exams" className="mt-1 max-h-40 max-w-full border bg-white" style={{ borderColor: "var(--border)" }} />
          </details>
        )}
      </div>

      {doc && (
        <div className="mx-auto max-w-4xl space-y-3 px-2 py-3">
          {aspects.map((aspect, i) => {
            const n = i + 1;
            return (
              <PageView
                key={n}
                doc={doc}
                pageNumber={n}
                aspect={aspect}
                boxes={boxesByPage.get(n) ?? []}
                activeIdx={active}
                ghosts={ghostsByPage.get(n) ?? []}
                elRef={(el) => (pageEls.current[n] = el)}
                onSelect={setActive}
                onUpdate={setRegion}
                onDraw={(region) => setDraft((d) => (d ? (setActive(d.regions.length), { ...d, fromSuggestion: false, regions: [...d.regions, normalizeRegion(region)] }) : d))}
              />
            );
          })}
        </div>
      )}
      {pickTag && <TagPicker onPick={pickedTag} onClose={() => setPickTag(false)} />}
    </div>
  );
}
