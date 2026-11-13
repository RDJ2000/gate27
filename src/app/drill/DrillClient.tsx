"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { UNSEEN_UNTIL } from "@/core/papers";
import { todayIn } from "@/core/plan/generate";
import { SUBJECTS } from "@/core/syllabus";
import { linkedPapers } from "@/lib/local/db";

type Kind = "drill" | "sprint" | "weekly" | "subject" | "mixed";

/** Set up a topic drill, sprint or test from the questions on papers linked to this device. */
export function DrillClient() {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [n, setN] = useState(20);
  const [minutes, setMinutes] = useState(55);
  const [minutesTouched, setMinutesTouched] = useState(false);
  const [kind, setKind] = useState<Kind>("drill");
  const [includeLocked, setIncludeLocked] = useState(false);
  const [includeOut, setIncludeOut] = useState(false);
  const [linked, setLinked] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    void linkedPapers().then((m) => setLinked([...m.keys()]));
  }, []);

  const subjectDef = SUBJECTS.find((s) => s.name === subject);
  const lockedLinked = (linked ?? []).filter((p) => UNSEEN_UNTIL[p] && todayIn() < UNSEEN_UNTIL[p]);

  function changeN(v: number) {
    setN(v);
    if (!minutesTouched) setMinutes(Math.max(1, Math.round(v * 2.75))); // 20 questions -> 55 minutes
  }

  async function start() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/sittings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "drill",
          kind,
          n,
          minutes,
          subject: subject || null,
          topics: topics.length ? topics : undefined,
          includeLocked,
          includeOutOfSyllabus: includeOut,
          linkedPaperIds: linked ?? [],
          today: todayIn(),
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? `Could not set up the drill (${res.status})`);
      router.push(`/exam/${j.sitting._id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not set up the drill");
      setBusy(false);
    }
  }

  const box = "rounded border px-2 py-1";
  const bs = { borderColor: "var(--border)", background: "var(--bg)" } as const;

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <header className="flex items-baseline gap-4">
        <h1 className="text-xl font-semibold">Topic drill</h1>
        <Link href="/" className="muted text-sm underline">
          Today
        </Link>
        <Link href="/sittings" className="muted text-sm underline">
          Sittings
        </Link>
      </header>
      <p className="muted text-sm">
        Questions come only from papers linked on this device ({linked === null ? "checking…" : linked.length}), already marked and keyed, and in the 2027 syllabus.
        Questions you have not seen come first.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Kind</span>
          <select className={`${box} w-full`} style={bs} value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            <option value="drill">Topic drill</option>
            <option value="sprint">Sprint</option>
            <option value="weekly">Weekly test</option>
            <option value="subject">Subject test</option>
            <option value="mixed">Mixed</option>
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>Subject</span>
          <select
            className={`${box} w-full`}
            style={bs}
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setTopics([]);
            }}
          >
            <option value="">Any subject (mixed)</option>
            {SUBJECTS.map((s) => (
              <option key={s.name}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span>Questions</span>
          <input type="number" min={1} max={65} className={`${box} w-full`} style={bs} value={n} onChange={(e) => changeN(Math.min(65, Math.max(1, Number(e.target.value) || 1)))} />
        </label>
        <label className="space-y-1 text-sm">
          <span>Minutes</span>
          <input
            type="number"
            min={1}
            max={300}
            className={`${box} w-full`}
            style={bs}
            value={minutes}
            onChange={(e) => {
              setMinutesTouched(true);
              setMinutes(Math.min(300, Math.max(1, Number(e.target.value) || 1)));
            }}
          />
        </label>
      </div>

      {subjectDef && (
        <fieldset className="space-y-1">
          <legend className="text-sm">Topics (none ticked means the whole subject)</legend>
          <div className="grid gap-x-3 sm:grid-cols-2">
            {subjectDef.topics
              .filter((t) => t.in2027 || includeOut)
              .map((t) => (
                <label key={t.name} className="flex items-center gap-2 py-0.5 text-sm">
                  <input type="checkbox" checked={topics.includes(t.name)} onChange={(e) => setTopics((cur) => (e.target.checked ? [...cur, t.name] : cur.filter((x) => x !== t.name)))} />
                  {t.name}
                </label>
              ))}
          </div>
        </fieldset>
      )}

      <div className="space-y-1 text-sm">
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={includeLocked} onChange={(e) => setIncludeLocked(e.target.checked)} className="mt-1" />
          <span>
            Include papers kept unseen for their full-paper date
            {lockedLinked.length > 0 && <span style={{ color: "var(--fixed)" }}> (linked here and locked now: {lockedLinked.join(", ")})</span>}
          </span>
        </label>
        {includeLocked && (
          <p className="text-xs" role="alert" style={{ color: "var(--fixed)" }}>
            Warning: you will see questions from papers you have not sat yet, which spoils them as unseen full papers.
          </p>
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={includeOut} onChange={(e) => setIncludeOut(e.target.checked)} />
          Include topics that are out of the 2027 syllabus
        </label>
      </div>

      <div className="flex items-center gap-3">
        <button className="btn" onClick={() => void start()} disabled={busy || linked === null}>
          {busy ? "Setting up…" : "Set up drill"}
        </button>
        <span className="muted text-xs">Nothing starts yet: you will check the questions are ready, then press Start.</span>
      </div>
      {err && (
        <p role="alert" className="text-sm" style={{ color: "#c0392b" }}>
          {err}
        </p>
      )}
    </main>
  );
}
