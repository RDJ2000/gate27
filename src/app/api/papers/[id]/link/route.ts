import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getPaper, linkPaper } from "@/lib/server/papers";

export const runtime = "nodejs";

const Body = z.object({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  pageCount: z.number().int().min(1).max(500),
  filename: z.string().min(1).max(200),
  clearRegions: z.boolean().optional(),
});

/** Stores only the file's hash, page count and name. Never any PDF content. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  const db = await getDb();
  if (!(await getPaper(db, id))) return NextResponse.json({ error: "unknown paper" }, { status: 404 });
  return NextResponse.json({ paper: await linkPaper(db, id, body.data) });
}
