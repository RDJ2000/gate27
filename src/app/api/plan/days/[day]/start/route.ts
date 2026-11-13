import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { serverToday } from "@/lib/server/today";
import { fail, noStore } from "@/lib/server/http";
import { startPlanSitting } from "@/lib/server/plan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ slot: z.union([z.literal(1), z.literal(2)]), linkedPaperIds: z.array(z.string()).max(60) });

/** Set up (or resume) one of the day's sittings from its plan specification. */
export async function POST(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const day = Number((await params).day);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(day) || day < 1 || day > 85 || !body.success) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  try {
    const sitting = await startPlanSitting(await getDb(), day, body.data.slot, { linkedPaperIds: body.data.linkedPaperIds, today: serverToday() });
    return NextResponse.json({ sitting }, noStore);
  } catch (e) {
    return fail(e);
  }
}
