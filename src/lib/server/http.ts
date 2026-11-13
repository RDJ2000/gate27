import { NextResponse } from "next/server";
import { SittingError } from "./sittings";

/** Map domain errors to JSON responses. Anything else is rethrown (a 500). */
export function fail(e: unknown): NextResponse {
  if (e instanceof SittingError) return NextResponse.json({ error: e.message, code: e.code, serverNow: Date.now() }, { status: e.status, headers: { "cache-control": "no-store" } });
  throw e;
}

export const noStore = { headers: { "cache-control": "no-store" } } as const;
