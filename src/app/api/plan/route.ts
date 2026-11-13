import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { serverToday } from "@/lib/server/today";
import { finalizeExpired } from "@/lib/server/sittings";
import { syncPlan } from "@/lib/server/plan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The plan, with missed days rolled forward first. "Today" is the Asia/Kolkata calendar day on the server clock,
 * so a wrong device clock cannot move the plan.
 */
export async function GET() {
  const db = await getDb();
  await finalizeExpired(db);
  return NextResponse.json(await syncPlan(db, serverToday()), { headers: { "cache-control": "no-store" } });
}
