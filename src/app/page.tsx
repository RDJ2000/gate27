import { PLAN_END, PLAN_START, generatePlan, todayIn, type PlanDay } from "@/core/plan/generate";
import Link from "next/link";
import { ActiveSittings } from "./ActiveSittings";
import { LogoutButton } from "./LogoutButton";

export const dynamic = "force-dynamic";

const PHASES: Record<number, string> = {
  1: "Phase 1: learning",
  2: "Phase 2: revision round 1",
  3: "Phase 3: full papers",
  4: "Phase 4: final days",
};

function DayCard({ d, today }: { d: PlanDay; today: boolean }) {
  return (
    <li
      id={`d-${d.date}`}
      className="card p-3 text-sm"
      style={today ? { background: "var(--today)", borderColor: "var(--accent)" } : undefined}
    >
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-semibold">
          Day {d.day} · {d.dow} {d.date}
        </span>
        {d.fixed && (
          <span className="rounded px-1.5 text-xs" style={{ color: "var(--fixed)", border: "1px solid var(--fixed)" }}>
            fixed
          </span>
        )}
        {today && <span className="rounded px-1.5 text-xs font-semibold" style={{ background: "var(--accent)", color: "var(--accent-text)" }}>today</span>}
      </div>
      <p className="mt-1">{d.study.title}</p>
      <ul className="muted mt-1 list-disc pl-5">
        {d.sittings.map((s) => (
          <li key={s.slot}>
            Sitting {s.slot}: {s.label} · {s.n} q · {s.minutes} min
          </li>
        ))}
        {d.sittings.length === 0 && <li>No sittings</li>}
        <li>Error log: {d.errorLogTask}</li>
      </ul>
    </li>
  );
}

export default function TodayPage() {
  const plan = generatePlan();
  const today = todayIn();
  const current = plan.find((d) => d.date === today);
  const before = today < PLAN_START;
  const after = today > PLAN_END;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">GATE CS 2027</h1>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/drill" className="underline">
            Drill
          </Link>
          <Link href="/sittings" className="underline">
            Sittings
          </Link>
          <Link href="/papers" className="underline">
            Papers
          </Link>
          <LogoutButton />
        </nav>
      </header>

      <ActiveSittings />

      <section aria-labelledby="today-h" className="space-y-2">
        <h2 id="today-h" className="font-semibold">
          Today
        </h2>
        {current ? (
          <ul>
            <DayCard d={current} today />
          </ul>
        ) : (
          <p className="muted text-sm">
            {before ? `The plan starts on ${PLAN_START}.` : after ? "The plan has ended." : "No plan day for today."}
          </p>
        )}
        <p className="muted text-xs">
          Read-only plan view. Papers, drills, ticking, roll-forward and the paper "not marked / not linked" warnings arrive in later steps.
        </p>
      </section>

      {[1, 2, 3, 4].map((p) => (
        <section key={p} aria-labelledby={`ph-${p}`} className="space-y-2">
          <h2 id={`ph-${p}`} className="font-semibold">
            {PHASES[p]}
          </h2>
          <ul className="space-y-2">
            {plan
              .filter((d) => d.phase === p)
              .map((d) => (
                <DayCard key={d.day} d={d} today={d.date === today} />
              ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
