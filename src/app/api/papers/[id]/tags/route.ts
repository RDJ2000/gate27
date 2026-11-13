import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { BatchError, TagBatchIn, applyTags } from "@/lib/server/keys";

export const runtime = "nodejs";

/** Set subject/topic by question number (tagging screen or "topic by question number" CSV). */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = TagBatchIn.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body", detail: body.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  try {
    return NextResponse.json(await applyTags(await getDb(), id, body.data));
  } catch (e) {
    if (e instanceof BatchError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
