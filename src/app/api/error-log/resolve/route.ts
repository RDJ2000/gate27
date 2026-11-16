import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { prepareWeeklyResolve } from "@/lib/server/errorLog";
import { fail, noStore } from "@/lib/server/http";
import { toView } from "@/lib/server/sittings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ linkedPaperIds: z.array(z.string()).max(60), n: z.number().int().min(1).max(65).optional(), minutes: z.number().int().min(1).max(300).optional(), days: z.number().int().min(1).max(60).optional() });

/** Build the weekly re-solve drill from open errors. Run it from the exam screen like any other sitting. */
export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  try {
    const now = Date.now();
    const doc = await prepareWeeklyResolve(await getDb(), body.data, now);
    return NextResponse.json({ sitting: toView(doc, now) }, { status: 201, ...noStore });
  } catch (e) {
    return fail(e);
  }
}
