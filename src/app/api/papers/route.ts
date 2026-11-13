import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createCustomPaper, listPapers } from "@/lib/server/papers";

export const runtime = "nodejs";

export async function GET() {
  const db = await getDb();
  return NextResponse.json({ papers: await listPapers(db), serverNow: Date.now() });
}

/** Create a custom drill-only source (any PDF; never scheduled). */
export async function POST(req: Request) {
  const body = z.object({ title: z.string().min(1).max(80) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "title required" }, { status: 400 });
  const db = await getDb();
  return NextResponse.json({ paper: await createCustomPaper(db, body.data.title) }, { status: 201 });
}
