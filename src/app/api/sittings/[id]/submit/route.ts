import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { fail, noStore } from "@/lib/server/http";
import { submitSitting, toView } from "@/lib/server/sittings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Auto-mark and close. Idempotent: a second call returns the same result. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const now = Date.now();
    return NextResponse.json({ sitting: toView(await submitSitting(await getDb(), id, now), now) }, noStore);
  } catch (e) {
    return fail(e);
  }
}
