import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getPaper } from "@/lib/server/papers";
import { QuestionIn, deleteQuestion, putQuestions } from "@/lib/server/questions";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; number: string }> };

async function parse(ctx: Ctx) {
  const { id, number } = await ctx.params;
  const n = Number(number);
  const db = await getDb();
  const paper = await getPaper(db, id);
  if (!paper) return { error: NextResponse.json({ error: "unknown paper" }, { status: 404 }) } as const;
  const max = paper.kind === "official" ? 65 : 200;
  if (!Number.isInteger(n) || n < 1 || n > max) return { error: NextResponse.json({ error: `question number must be 1..${max}` }, { status: 400 }) } as const;
  return { db, id, n } as const;
}

/** Save one question as the user confirms it. Does not touch the answer key. */
export async function PUT(req: Request, ctx: Ctx) {
  const p = await parse(ctx);
  if ("error" in p) return p.error;
  const body = QuestionIn.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body", detail: body.error.issues.slice(0, 3) }, { status: 400 });
  await putQuestions(p.db, p.id, [{ number: p.n, q: body.data }]);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const p = await parse(ctx);
  if ("error" in p) return p.error;
  return NextResponse.json({ deleted: await deleteQuestion(p.db, p.id, p.n) });
}
