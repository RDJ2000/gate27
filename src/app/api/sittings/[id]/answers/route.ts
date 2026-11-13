import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { fail, noStore } from "@/lib/server/http";
import { AnswerWrite, saveAnswers } from "@/lib/server/sittings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Autosave. Rejected with 409 after the deadline or once submitted. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = AnswerWrite.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body", detail: body.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  try {
    return NextResponse.json(await saveAnswers(await getDb(), id, body.data), noStore);
  } catch (e) {
    return fail(e);
  }
}
