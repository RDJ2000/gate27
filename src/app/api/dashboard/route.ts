import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { dashboardData } from "@/lib/server/dashboard";
import { serverToday } from "@/lib/server/today";
import { finalizeExpired } from "@/lib/server/sittings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const db = await getDb();
  await finalizeExpired(db);
  return NextResponse.json(await dashboardData(db, serverToday()), { headers: { "cache-control": "no-store" } });
}
