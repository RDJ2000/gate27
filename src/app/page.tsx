import Link from "next/link";
import { ActiveSittings } from "./ActiveSittings";
import { LogoutButton } from "./LogoutButton";
import { TodayClient } from "./TodayClient";

export const dynamic = "force-dynamic";

export default function TodayPage() {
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
          <Link href="/dashboard" className="underline">
            Dashboard
          </Link>
          <Link href="/errors" className="underline">
            Errors
          </Link>
          <Link href="/syllabus" className="underline">
            Syllabus
          </Link>
          <Link href="/data" className="underline">
            Data
          </Link>
          <LogoutButton />
        </nav>
      </header>
      <ActiveSittings />
      <TodayClient />
    </main>
  );
}
