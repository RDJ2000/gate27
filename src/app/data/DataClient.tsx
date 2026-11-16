"use client";

import Link from "next/link";
import { useRef, useState } from "react";

const COLLECTIONS = ["papers", "questions", "planDays", "sittings", "errorLog", "settings"] as const;
const FORMAT = "gate-cs-2027-export";
const MAX_CHUNK_BYTES = 1_500_000; // well under serverless request limits

interface BackupFile {
  format: string;
  version: number;
  exportedAt: string;
  counts: Record<string, number>;
  collections: Record<string, Record<string, unknown>[]>;
}

/** Export everything to one JSON file, and restore it. Question PDFs and images are not part of it (they never leave this device). */
export function DataClient() {
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const picker = useRef<HTMLInputElement>(null);

  async function exportAll() {
    setBusy(true);
    setErr("");
    try {
      const collections: Record<string, unknown[]> = {};
      const counts: Record<string, number> = {};
      for (const name of COLLECTIONS) {
        collections[name] = [];
        let skip: number | null = 0;
        while (skip !== null) {
          setMsg(`Exporting ${name}… ${collections[name].length}`);
          const res: Response = await fetch(`/api/data/export?collection=${name}&skip=${skip}`, { cache: "no-store" });
          if (!res.ok) throw new Error(`Export of ${name} failed (${res.status})`);
          const page: { docs: unknown[]; next: number | null } = await res.json();
          collections[name].push(...page.docs);
          skip = page.next;
        }
        counts[name] = collections[name].length;
      }
      const file: BackupFile = { format: FORMAT, version: 1, exportedAt: new Date().toISOString(), counts, collections: collections as BackupFile["collections"] };
      const blob = new Blob([JSON.stringify(file)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `gate-cs-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setMsg(`Exported ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ")}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  async function importFile(file: File) {
    setErr("");
    let parsed: BackupFile;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      return setErr("That file is not valid JSON.");
    }
    if (parsed.format !== FORMAT || parsed.version !== 1 || typeof parsed.collections !== "object") return setErr("That is not a GATE CS 2027 backup file.");
    const names = COLLECTIONS.filter((c) => Array.isArray(parsed.collections[c]));
    const total = names.reduce((s, n) => s + parsed.collections[n].length, 0);
    const ask =
      mode === "replace"
        ? `Replace ALL current data with this backup (${total} records from ${new Date(parsed.exportedAt).toLocaleString()})? Everything now in the database is deleted first. This cannot be undone.`
        : `Merge this backup (${total} records from ${new Date(parsed.exportedAt).toLocaleString()}) into the current data? Records with the same id are overwritten.`;
    if (!confirm(ask)) return;
    setBusy(true);
    try {
      if (mode === "replace") {
        const res = await fetch("/api/data/clear", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ collections: names, confirm: true }) });
        if (!res.ok) throw new Error(`Could not clear the database (${res.status})`);
      }
      let done = 0;
      for (const name of names) {
        const docs = parsed.collections[name];
        let chunk: Record<string, unknown>[] = [];
        let bytes = 0;
        const flush = async () => {
          if (!chunk.length) return;
          const res = await fetch("/api/data/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ collection: name, docs: chunk }) });
          if (!res.ok) throw new Error(`Import of ${name} failed (${res.status}): ${(await res.json().catch(() => ({}))).error ?? ""}`);
          done += chunk.length;
          setMsg(`Restoring… ${done} of ${total}`);
          chunk = [];
          bytes = 0;
        };
        for (const d of docs) {
          const size = JSON.stringify(d).length;
          if (chunk.length >= 400 || (chunk.length && bytes + size > MAX_CHUNK_BYTES)) await flush();
          chunk.push(d);
          bytes += size;
        }
        await flush();
      }
      setMsg(`Restored ${done} records (${mode}). Reload other pages to see them.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-6">
      <header className="flex items-baseline gap-4">
        <h1 className="text-xl font-semibold">Your data</h1>
        <Link href="/" className="muted text-sm underline">Today</Link>
      </header>

      <section className="card space-y-2 p-4">
        <h2 className="font-semibold">Export</h2>
        <p className="muted text-sm">
          Downloads one JSON file with papers, questions, keys, tags, the plan, sittings and answers, the error log and settings. The paper PDFs and question images are not included: they stay on this device only.
        </p>
        <button className="btn" onClick={() => void exportAll()} disabled={busy}>
          {busy ? "Working…" : "Export all data"}
        </button>
      </section>

      <section className="card space-y-2 p-4">
        <h2 className="font-semibold">Import</h2>
        <fieldset className="space-y-1 text-sm">
          <legend className="sr-only">Import mode</legend>
          <label className="flex items-start gap-2">
            <input type="radio" name="mode" checked={mode === "merge"} onChange={() => setMode("merge")} className="mt-1" />
            <span>Merge: add and overwrite records from the file, keep everything else.</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name="mode" checked={mode === "replace"} onChange={() => setMode("replace")} className="mt-1" />
            <span>Replace: delete the current data first, then restore the file (a full restore).</span>
          </label>
        </fieldset>
        <input ref={picker} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
        <button className="rounded border px-3 py-2" style={{ borderColor: "var(--border)" }} onClick={() => picker.current?.click()} disabled={busy}>
          Choose a backup file…
        </button>
      </section>

      <p className="muted text-xs">For a database-level backup use <code>mongodump</code> against your Atlas URI (see the README).</p>
      <div aria-live="polite" role="status" className="text-sm">{msg}</div>
      {err && <p role="alert" className="text-sm" style={{ color: "#c0392b" }}>{err}</p>}
    </main>
  );
}
