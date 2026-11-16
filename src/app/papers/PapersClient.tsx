"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { linkState } from "@/core/link";
import { ImportFile } from "@/core/importFile";
import { UNSEEN_UNTIL } from "@/core/papers";
import { linkedPapers, requestPersistence, type PdfRec } from "@/lib/local/db";
import { analyzeFile, commitLink, type Analyzed } from "@/lib/local/link";

interface Paper {
  _id: string;
  kind: "official" | "custom";
  title: string;
  filename: string | null;
  sha256: string | null;
  pageCount: number | null;
  markedCount: number;
  keyedCount: number;
  taggedCount: number;
}

const BADGE: Record<string, { text: string; color: string }> = {
  linked: { text: "Linked", color: "#1e8e3e" },
  "not-linked": { text: "Not linked", color: "var(--muted)" },
  differs: { text: "File differs", color: "var(--fixed)" },
};

export function PapersClient() {
  const params = useSearchParams();
  const router = useRouter();
  const highlight = params.get("link");
  const [papers, setPapers] = useState<Paper[]>([]);
  const [local, setLocal] = useState<Map<string, PdfRec>>(new Map());
  const [pending, setPending] = useState<Analyzed[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [customTitle, setCustomTitle] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const importPicker = useRef<HTMLInputElement>(null);
  const [importLog, setImportLog] = useState<{ ok: boolean; text: string }[]>([]);
  const targetPaper = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/papers");
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      setPapers((await res.json()).papers);
      setLocal(await linkedPapers());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load papers");
    }
  }, []);

  useEffect(() => {
    void refresh();
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, [refresh]);

  const addLog = (m: string) => setLog((l) => [m, ...l].slice(0, 12));

  async function handleFiles(files: File[], forcePaper?: string) {
    const pdfs = files.filter((f) => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
    if (!pdfs.length) return;
    setBusy(true);
    setError("");
    const unresolved: Analyzed[] = [];
    try {
      // the paper list may not have arrived yet if files are dropped right after the page opens
      let list = papers;
      if (!list.length) {
        const r = await fetch("/api/papers");
        if (r.ok) list = (await r.json()).papers;
      }
      for (const f of pdfs) {
        const a = await analyzeFile(f, list);
        if (a.error) {
          addLog(`${f.name}: ${a.error}`);
          continue;
        }
        const paperId = forcePaper ?? a.paperId;
        if (!paperId) {
          unresolved.push({ ...a, paperId: null });
          continue;
        }
        const target = list.find((p) => p._id === paperId);
        if ((a.mismatch || (forcePaper && target?.sha256 && target.sha256 !== a.sha256)) || a.suspectKey) {
          unresolved.push({ ...a, paperId, mismatch: !!(target?.sha256 && target.sha256 !== a.sha256) });
          continue;
        }
        await commitLink(a, paperId);
        addLog(`${f.name} → ${target?.title ?? paperId} (${a.reason === "hash" ? "matched by hash" : "matched by filename"})`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Linking failed");
    } finally {
      setPending((p) => [...p, ...unresolved]);
      setPersisted(await requestPersistence());
      await refresh();
      setBusy(false);
    }
  }

  async function resolve(a: Analyzed, paperId: string, clearRegions: boolean) {
    setBusy(true);
    try {
      await commitLink(a, paperId, { clearRegions });
      addLog(`${a.file.name} → ${papers.find((p) => p._id === paperId)?.title ?? paperId}${clearRegions ? " (regions cleared, re-mark)" : ""}`);
      setPending((p) => p.filter((x) => x !== a));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Linking failed");
    } finally {
      setBusy(false);
    }
  }

  /** Import paper.json files made by `npm run extract`: only regions, keys, tags and the file hash are sent. */
  async function handleImport(files: File[]) {
    setBusy(true);
    const lines: { ok: boolean; text: string }[] = [];
    for (const f of files) {
      try {
        const parsed = ImportFile.safeParse(JSON.parse(await f.text()));
        if (!parsed.success) {
          lines.push({ ok: false, text: `${f.name}: not a paper.json from the extractor (${parsed.error.issues[0]?.path.join(".")}: ${parsed.error.issues[0]?.message})` });
          continue;
        }
        const res = await fetch("/api/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          lines.push({ ok: false, text: `${parsed.data.paperId}: ${body.error ?? res.status}` });
          continue;
        }
        const issues = parsed.data.issues?.length ? `, ${parsed.data.issues.length} extractor issue(s)` : "";
        lines.push({
          ok: true,
          text: `${parsed.data.paperId}: ${body.questions} questions, ${body.keys} keys, ${body.tagsApplied} auto-tags${body.tagsKeptManual ? `, ${body.tagsKeptManual} manual tags kept` : ""}${body.regionsKept ? `, ${body.regionsKept} existing regions kept` : ""}${issues}${body.hashChanged ? ". The file hash changed: re-link this paper." : ""}`,
        });
      } catch {
        lines.push({ ok: false, text: `${f.name}: could not read this file as JSON` });
      }
    }
    setImportLog((l) => [...lines, ...l].slice(0, 20));
    await refresh();
    setBusy(false);
  }

  /** Freeze a full paper's questions and open the pre-start screen. Needs the PDF linked on this device. */
  async function takeFull(paperId: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/sittings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "full", paperId, linkedPaperIds: [...local.keys()] }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Could not set up the paper (${res.status})`);
      router.push(`/exam/${j.sitting._id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not set up the paper");
      setBusy(false);
    }
  }

  async function addCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const res = await fetch("/api/papers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: customTitle }) });
    if (res.ok) {
      setCustomTitle("");
      await refresh();
    } else setError("Could not create the source");
  }

  const official = papers.filter((p) => p.kind === "official");
  const custom = papers.filter((p) => p.kind === "custom");
  const missing = official.filter((p) => !local.has(p._id)).length;

  const row = (p: Paper) => {
    const l = local.get(p._id);
    const st = linkState(p.sha256, l?.sha256 ?? null);
    const lockedUntil = UNSEEN_UNTIL[p._id];
    return (
      <li
        key={p._id}
        className="card flex flex-wrap items-center gap-x-4 gap-y-2 p-3 text-sm"
        style={highlight === p._id ? { borderColor: "var(--accent)", borderWidth: 2 } : undefined}
      >
        <div className="min-w-40 flex-1">
          <div className="font-semibold">{p.title}</div>
          <div className="muted text-xs">
            {p.filename ?? "no file linked yet"}
            {lockedUntil && ` · unseen until ${lockedUntil}`}
          </div>
        </div>
        <span className="rounded px-2 py-0.5 text-xs font-semibold" style={{ color: BADGE[st].color, border: `1px solid ${BADGE[st].color}` }}>
          {BADGE[st].text}
        </span>
        <span className="muted text-xs" title="marked / keyed / tagged">
          {p.markedCount}/{p.keyedCount}/{p.taggedCount} of {p.kind === "official" ? 65 : "any"}
        </span>
        <div className="flex gap-2">
          <button
            className="rounded border px-2 py-1"
            style={{ borderColor: "var(--border)" }}
            onClick={() => {
              targetPaper.current = p._id;
              picker.current?.click();
            }}
          >
            {st === "not-linked" ? "Link file" : "Replace file"}
          </button>
          {l ? (
            <Link className="btn !px-3 !py-1" href={`/papers/${encodeURIComponent(p._id)}/mark`}>
              Mark
            </Link>
          ) : (
            <span className="muted self-center text-xs">link to mark</span>
          )}
          {l && p.kind === "official" && (
            <button className="rounded border px-2 py-1" style={{ borderColor: "var(--border)" }} disabled={busy} onClick={() => void takeFull(p._id)}>
              Take full paper
            </button>
          )}
          <Link className="rounded border px-2 py-1" style={{ borderColor: "var(--border)" }} href={`/papers/${encodeURIComponent(p._id)}/keys`}>
            Keys
          </Link>
          <Link className="rounded border px-2 py-1" style={{ borderColor: "var(--border)" }} href={`/papers/${encodeURIComponent(p._id)}/tag`}>
            Tag
          </Link>
        </div>
      </li>
    );
  };

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Link papers on this device</h1>
        <nav className="flex gap-4 text-sm">
          <Link href="/syllabus" className="muted underline">
            Syllabus
          </Link>
          <Link href="/" className="muted underline">
            Today
          </Link>
        </nav>
      </header>

      <p className="muted text-sm">
        PDFs stay in this browser (IndexedDB). Only each file&apos;s SHA-256, page count and filename are saved to the server.
        {persisted === false && " Persistent storage was not granted, so the browser may clear files when space is low."}
        {persisted === true && " Persistent storage is on."}
      </p>

      <input
        ref={picker}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          const forced = targetPaper.current ?? undefined;
          targetPaper.current = null;
          e.target.value = "";
          void handleFiles(files, files.length === 1 ? forced : undefined);
        }}
      />

      <div
        role="button"
        tabIndex={0}
        aria-label="Drop PDF files here, or press Enter to choose files"
        className="card flex min-h-28 cursor-pointer items-center justify-center p-4 text-center text-sm"
        style={dragging ? { borderColor: "var(--accent)", background: "var(--today)" } : { borderStyle: "dashed" }}
        onClick={() => {
          targetPaper.current = null;
          picker.current?.click();
        }}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (targetPaper.current = null, picker.current?.click())}
        onDragOver={(e) => (e.preventDefault(), setDragging(true))}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles([...e.dataTransfer.files]);
        }}
      >
        {busy ? "Working…" : "Drop one or many paper PDFs here (or click to choose)"}
      </div>

      {error && (
        <p role="alert" className="text-sm" style={{ color: "#c0392b" }}>
          {error}
        </p>
      )}

      {pending.length > 0 && (
        <section className="space-y-2" aria-label="Files that need a decision">
          <h2 className="font-semibold">Needs your decision</h2>
          {pending.map((a, i) => (
            <div key={i} className="card space-y-2 p-3 text-sm">
              <div className="font-semibold">{a.file.name}</div>
              {a.suspectKey && <p style={{ color: "var(--fixed)" }}>The name looks like an answer key, not a question paper.</p>}
              {a.paperId && a.mismatch && (
                <p style={{ color: "var(--fixed)" }}>
                  This file differs from the one that was marked for {papers.find((p) => p._id === a.paperId)?.title}. Marked regions may not line up.
                </p>
              )}
              {!a.paperId && <p>Could not tell which paper this is.</p>}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="rounded border px-2 py-1"
                  style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                  value={a.paperId ?? ""}
                  aria-label={`Paper for ${a.file.name}`}
                  onChange={(e) => {
                    const id = e.target.value || null;
                    const t = papers.find((p) => p._id === id);
                    setPending((l) => l.map((x) => (x === a ? { ...a, paperId: id, mismatch: !!(t?.sha256 && t.sha256 !== a.sha256) } : x)));
                  }}
                >
                  <option value="">Choose paper…</option>
                  {papers.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <button className="btn !px-3 !py-1" disabled={!a.paperId || busy} onClick={() => a.paperId && resolve(a, a.paperId, false)}>
                  {a.mismatch ? "Keep marked regions" : "Link"}
                </button>
                {a.mismatch && (
                  <button className="rounded border px-3 py-1" style={{ borderColor: "var(--border)" }} disabled={!a.paperId || busy} onClick={() => a.paperId && resolve(a, a.paperId, true)}>
                    Re-mark (clear regions)
                  </button>
                )}
                <button className="muted underline" onClick={() => setPending((l) => l.filter((x) => x !== a))}>
                  Skip
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-2" aria-label="Import extracted data">
        <h2 className="font-semibold">Import extracted data</h2>
        <p className="muted text-xs">
          Run <code>npm run extract</code> on your PDFs, then choose the <code>paper.json</code> files here. Only regions, answer keys, tags and file hashes are
          saved; question text and images stay on your machine.
        </p>
        <input
          ref={importPicker}
          type="file"
          accept="application/json,.json"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void handleImport(files);
          }}
        />
        <button className="rounded border px-3 py-1 text-sm" style={{ borderColor: "var(--border)" }} disabled={busy} onClick={() => importPicker.current?.click()}>
          Choose paper.json files…
        </button>
        {importLog.length > 0 && (
          <ul className="text-xs" aria-live="polite">
            {importLog.map((l, i) => (
              <li key={i} style={{ color: l.ok ? "#1e8e3e" : "#c0392b" }}>
                {l.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2" aria-label="Official papers">
        <h2 className="font-semibold">
          Official papers{" "}
          <span className="muted text-sm font-normal">
            ({official.length - missing} of {official.length} linked on this device)
          </span>
        </h2>
        <p className="muted text-xs">Counts are marked / keyed / tagged questions.</p>
        <ul className="space-y-2">{official.map(row)}</ul>
      </section>

      <section className="space-y-2" aria-label="Custom sources">
        <h2 className="font-semibold">Custom sources (drill only, never scheduled)</h2>
        <form onSubmit={addCustom} className="flex gap-2">
          <input
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Name, e.g. Practice set A"
            aria-label="Custom source name"
            className="flex-1 rounded border px-3 py-2 text-sm"
            style={{ borderColor: "var(--border)", background: "var(--bg)" }}
          />
          <button className="btn" disabled={!customTitle.trim()}>
            Add
          </button>
        </form>
        <ul className="space-y-2">{custom.map(row)}</ul>
      </section>

      {log.length > 0 && (
        <section aria-label="Recent activity">
          <h2 className="font-semibold">Recent</h2>
          <ul className="muted list-disc pl-5 text-xs">
            {log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
