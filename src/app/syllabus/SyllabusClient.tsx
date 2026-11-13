"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

interface View {
  subjects: { name: string; topics: { name: string; in2027: boolean; defaultIn2027: boolean; questions: number }[] }[];
}

export function SyllabusClient() {
  const [view, setView] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/syllabus");
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      setView(await res.json());
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(subject: string, topic: string, in2027: boolean) {
    // optimistic, rolled back on failure
    setView((v) => v && { subjects: v.subjects.map((s) => (s.name === subject ? { ...s, topics: s.topics.map((t) => (t.name === topic ? { ...t, in2027 } : t)) } : s)) });
    try {
      const res = await fetch("/api/settings/syllabus", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ subject, topic, in2027 }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Save failed (${res.status})`);
      setMsg(`${topic}: ${in2027 ? "in" : "out of"} the 2027 syllabus${j.questionsUpdated ? ` (${j.questionsUpdated} question(s) updated)` : ""}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
      await load();
    }
  }

  if (err && !view) return <main className="p-6" role="alert">{err}</main>;
  if (!view) return <main className="p-6 muted">Loading…</main>;

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header className="flex items-baseline gap-4">
        <h1 className="text-xl font-semibold">2027 syllabus</h1>
        <Link href="/" className="muted text-sm underline">Today</Link>
        <Link href="/papers" className="muted text-sm underline">Papers</Link>
        <span className="muted ml-auto text-sm" role="status" aria-live="polite">{msg}</span>
      </header>
      <p className="muted text-sm">
        Untick a topic to take it out of the syllabus. Questions on it stay in your data but are left out of drills.
        The built-in 2027 changes (UDP, ARP, DHCP, ICMP, SMTP, FTP, email, flooding and magnetic disk removed; K-maps and tabular method explicit) are the defaults.
      </p>
      {err && <p role="alert" className="text-sm" style={{ color: "#c0392b" }}>{err}</p>}
      {view.subjects.map((s) => (
        <section key={s.name} className="card p-3" aria-label={s.name}>
          <h2 className="font-semibold">{s.name}</h2>
          <ul className="mt-1 grid gap-x-4 sm:grid-cols-2">
            {s.topics.map((t) => (
              <li key={t.name}>
                <label className="flex items-center gap-2 py-0.5 text-sm">
                  <input type="checkbox" checked={t.in2027} onChange={(e) => void toggle(s.name, t.name, e.target.checked)} />
                  <span style={t.in2027 ? undefined : { textDecoration: "line-through", opacity: 0.7 }}>{t.name}</span>
                  <span className="muted text-xs">
                    {t.questions ? `${t.questions} q` : ""}
                    {t.in2027 !== t.defaultIn2027 ? " · changed" : ""}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
