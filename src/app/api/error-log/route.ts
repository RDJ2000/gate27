import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ErrorIn, listErrors, saveError, unloggedCount } from "@/lib/server/errorLog";
import { fail, noStore } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const status = p.get("status");
  const sittingId = p.get("sittingId") ?? undefined;
  const db = await getDb();
  const entries = await listErrors(db, {
    sittingId,
    status: status === "open" || status === "resolved" ? status : "all",
    subject: p.get("subject") ?? undefined,
    cause: p.get("cause") ?? undefined,
  });
  return NextResponse.json({ entries, ...(sittingId && /^[0-9a-f]{24}$/i.test(sittingId) ? { unlogged: await unloggedCount(db, sittingId) } : {}) }, noStore);
}

/** Log (or edit) the cause and one-line fix for a wrong or skipped question. */
export async function PUT(req: Request) {
  const body = ErrorIn.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body", detail: body.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  try {
    return NextResponse.json({ entry: await saveError(await getDb(), body.data) }, noStore);
  } catch (e) {
    return fail(e);
  }
}
