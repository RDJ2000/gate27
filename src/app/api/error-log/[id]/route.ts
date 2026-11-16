import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { setResolved } from "@/lib/server/errorLog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Mark an error-log entry resolved or open again. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = z.object({ resolved: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!body.success || !/^[0-9a-f]{24}:[\w-]{1,40}:\d{1,3}$/i.test(decodeURIComponent(id))) return NextResponse.json({ error: "invalid request" }, { status: 400 });
  const ok = await setResolved(await getDb(), decodeURIComponent(id), body.data.resolved);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not found" }, { status: 404 });
}
