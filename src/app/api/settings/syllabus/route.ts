import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { SettingsError, setTopicInSyllabus, syllabusView } from "@/lib/server/settings";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await syllabusView(await getDb()));
}

/** Mark a topic in or out of the 2027 syllabus (out-of-syllabus topics are excluded from drills). */
export async function PUT(req: Request) {
  const body = z.object({ subject: z.string().max(60), topic: z.string().max(80), in2027: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid body" }, { status: 400 });
  try {
    return NextResponse.json(await setTopicInSyllabus(await getDb(), body.data.subject, body.data.topic, body.data.in2027));
  } catch (e) {
    if (e instanceof SettingsError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
