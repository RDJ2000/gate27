import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { fail, noStore } from "@/lib/server/http";
import { discardPrepared, getSitting, toView } from "@/lib/server/sittings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Current state. If the deadline has passed this submits the sitting first, so reopening after expiry shows the result. */
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    const now = Date.now();
    return NextResponse.json({ sitting: toView(await getSitting(await getDb(), id, now), now) }, noStore);
  } catch (e) {
    return fail(e);
  }
}

/** Discard a sitting that has not started. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    return NextResponse.json({ deleted: await discardPrepared(await getDb(), id) }, noStore);
  } catch (e) {
    return fail(e);
  }
}
