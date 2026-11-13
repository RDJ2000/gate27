"use client";

import { useEffect, useState } from "react";
import { linkedPapers } from "@/lib/local/db";
import { analyzeFile, commitLink } from "@/lib/local/link";

interface P {
  _id: string;
  title: string;
  sha256: string | null;
}

/**
 * Shows which of `paperIds` are not linked on this device and lets you link them without leaving the page.
 * Used on the exam screens: the clock keeps running while you link.
 */
export function MissingPapers({ paperIds, refreshKey, onLinked }: { paperIds: string[]; refreshKey?: number; onLinked: () => void }) {
  const [papers, setPapers] = useState<P[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const ids = paperIds.join(",");

  useEffect(() => {
    let dead = false;
    (async () => {
      const [local, res] = await Promise.all([linkedPapers(), fetch("/api/papers")]);
      if (dead) return;
      if (res.ok) setPapers((await res.json()).papers);
      setMissing(paperIds.filter((id) => !local.has(id)));
    })().catch(() => undefined);
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, refreshKey]);

  if (!missing.length) return null;
  const title = (id: string) => papers.find((p) => p._id === id)?.title ?? id;

  async function handle(files: File[]) {
    setBusy(true);
    setMsg("");
    const lines: string[] = [];
    try {
      for (const f of files) {
        const a = await analyzeFile(f, papers);
        const target = a.paperId && missing.includes(a.paperId) ? a.paperId : null;
        if (a.error || !target) {
          lines.push(`${f.name}: ${a.error ?? "not one of the papers needed here"}`);
          continue;
        }
        await commitLink(a, target);
        lines.push(`${f.name} linked as ${title(target)}`);
      }
    } catch (e) {
      lines.push(e instanceof Error ? e.message : "Linking failed");
    }
    setMsg(lines.join(" · "));
    setBusy(false);
    onLinked();
  }

  return (
    <div className="card space-y-2 p-3 text-sm" style={{ borderColor: "var(--fixed)" }} role="alert">
      <div>
        <strong>Not linked on this device:</strong> {missing.map(title).join(", ")}. {" "}
        <span className="muted">The questions from these papers cannot be shown until you choose their PDFs. The clock keeps running.</span>
      </div>
      <input type="file" accept="application/pdf,.pdf" multiple disabled={busy} aria-label="Choose the missing paper PDFs" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void handle(f); }} />
      {msg && <div className="muted text-xs">{msg}</div>}
    </div>
  );
}
