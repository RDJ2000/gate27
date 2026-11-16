import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { COLLECTIONS, exportPage, isCollection } from "@/lib/server/dataIO";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One page of one collection (Extended JSON). The browser assembles the pages into a single backup file. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const name = p.get("collection") ?? "";
  const skip = Math.max(0, Number(p.get("skip") ?? 0) || 0);
  if (!isCollection(name)) return NextResponse.json({ error: `collection must be one of ${COLLECTIONS.join(", ")}` }, { status: 400 });
  return NextResponse.json(await exportPage(await getDb(), name, skip), { headers: { "cache-control": "no-store" } });
}
