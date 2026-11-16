import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { clearCollections } from "@/lib/server/dataIO";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Empty the named collections (used first when restoring a backup in "replace" mode). Requires an explicit confirmation flag. */
export async function POST(req: Request) {
  const body = z.object({ collections: z.array(z.string()).min(1).max(6), confirm: z.literal(true) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid request: confirm must be true" }, { status: 400 });
  try {
    await clearCollections(await getDb(), body.data.collections);
    return NextResponse.json({ cleared: body.data.collections });
  } catch (e) {
    if (e instanceof RangeError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
