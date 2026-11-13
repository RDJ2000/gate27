import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { fail, noStore } from "@/lib/server/http";
import { PrepareIn, listSittings, prepareDrill, prepareFull, toView } from "@/lib/server/sittings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const status = new URL(req.url).searchParams.get("status");
  const s = status === "active" || status === "prepared" || status === "submitted" ? status : undefined;
  return NextResponse.json({ sittings: await listSittings(await getDb(), { status: s }), serverNow: Date.now() }, noStore);
}

/** Freeze the questions for a sitting. The clock does not start until POST /api/sittings/:id/start. */
export async function POST(req: Request) {
  const body = PrepareIn.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body", detail: body.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  try {
    const db = await getDb();
    const now = Date.now();
    const doc = body.data.mode === "full" ? await prepareFull(db, body.data, now) : await prepareDrill(db, body.data, undefined, now);
    return NextResponse.json({ sitting: toView(doc, now) }, { status: 201, ...noStore });
  } catch (e) {
    return fail(e);
  }
}
