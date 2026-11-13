import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { serverToday } from "@/lib/server/today";
import { PlanError, planMove, planSkip, planTick, planUnskip } from "@/lib/server/plan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("tick"),
    target: z.union([z.object({ kind: z.literal("study") }), z.object({ kind: z.literal("errorLog") }), z.object({ kind: z.literal("sitting"), slot: z.union([z.literal(1), z.literal(2)]) })]),
    done: z.boolean(),
  }),
  z.object({ action: z.literal("skip") }),
  z.object({ action: z.literal("unskip") }),
  z.object({ action: z.literal("move"), to: z.number().int().min(1).max(85), force: z.boolean().optional() }),
]);

/** Tick tasks, skip/unskip a day, or move/swap a day's work to another date. */
export async function PATCH(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const day = Number((await params).day);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(day) || day < 1 || day > 85 || !body.success) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  const db = await getDb();
  try {
    const b = body.data;
    if (b.action === "tick") await planTick(db, day, b.target, b.done);
    else if (b.action === "skip") await planSkip(db, day);
    else if (b.action === "unskip") await planUnskip(db, day);
    else await planMove(db, day, b.to, serverToday(), b.force);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof PlanError) return NextResponse.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
