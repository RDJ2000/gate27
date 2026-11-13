import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { fail, noStore } from "@/lib/server/http";
import { startSitting, toView } from "@/lib/server/sittings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Store startedAt and durationMs on the server and start the clock. Idempotent. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const now = Date.now();
    return NextResponse.json({ sitting: toView(await startSitting(await getDb(), id, now), now) }, noStore);
  } catch (e) {
    return fail(e);
  }
}
