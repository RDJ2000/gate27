import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ImportBody, importDocs } from "@/lib/server/dataIO";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Restore one chunk of documents (upsert by _id). Chunks are small to stay under serverless body limits. */
export async function POST(req: Request) {
  const body = ImportBody.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  try {
    return NextResponse.json({ imported: await importDocs(await getDb(), body.data.collection, body.data.docs) });
  } catch (e) {
    if (e instanceof RangeError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
