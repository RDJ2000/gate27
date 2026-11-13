import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getPaper } from "@/lib/server/papers";
import { QuestionBatchIn, listQuestions, putQuestions } from "@/lib/server/questions";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  if (!(await getPaper(db, id))) return NextResponse.json({ error: "unknown paper" }, { status: 404 });
  return NextResponse.json({ questions: await listQuestions(db, id) });
}

/** Batch upsert (used by "Accept all suggestions"). */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = QuestionBatchIn.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body", detail: body.error.issues.slice(0, 3) }, { status: 400 });
  const db = await getDb();
  const paper = await getPaper(db, id);
  if (!paper) return NextResponse.json({ error: "unknown paper" }, { status: 404 });
  const max = paper.kind === "official" ? 65 : 200;
  if (body.data.some((q) => q.number > max)) return NextResponse.json({ error: `question number must be 1..${max}` }, { status: 400 });
  const n = await putQuestions(db, id, body.data.map(({ number, ...q }) => ({ number, q })));
  return NextResponse.json({ saved: n });
}
