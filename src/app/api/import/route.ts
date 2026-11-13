import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ImportFile } from "@/core/importFile";
import { ImportError, importPaper } from "@/lib/server/importer";

export const runtime = "nodejs";

/** Import one paper's extracted metadata (regions, keys, tags, hash). Text and images are not accepted: unknown fields are stripped. */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const parsed = ImportFile.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid import file", detail: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  }
  try {
    const db = await getDb();
    const result = await importPaper(db, parsed.data, { overwriteRegions: url.searchParams.get("overwrite") === "regions" });
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof ImportError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
