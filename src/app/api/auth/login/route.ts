import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireEnv } from "@/lib/env";
import { passwordMatches } from "@/lib/auth/password";
import { clearFailures, clientKey, isLimited, recordFailure } from "@/lib/auth/rateLimit";
import { SESSION_COOKIE, cookieOptions, signSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let password = "";
  try {
    const body = await req.json();
    if (typeof body?.password === "string") password = body.password.slice(0, 512);
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const db = await getDb();
  const key = clientKey(req.headers);
  if (await isLimited(db, key)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in 15 minutes." },
      { status: 429, headers: { "Retry-After": "900" } },
    );
  }

  if (!passwordMatches(password, requireEnv("APP_PASSWORD"))) {
    await recordFailure(db, key);
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  await clearFailures(db, key);
  const token = await signSession(requireEnv("SESSION_SECRET"));
  const res = NextResponse.json({ ok: true });
  const secure = process.env.NODE_ENV !== "development";
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(secure));
  return res;
}
