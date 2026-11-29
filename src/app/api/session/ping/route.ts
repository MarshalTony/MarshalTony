import { NextResponse } from "next/server";
import { getCurrentUser, idleTimeoutMinutes, touchSession } from "@/server/auth";

/**
 * "Still working": the idle timer calls this about once a minute while someone types or clicks on a page,
 * so the server does not sign out a teacher who is busy entering marks without saving. 401 = already signed out.
 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401, headers: { "Cache-Control": "no-store" } });
  await touchSession(user.sessionId);
  return NextResponse.json({ ok: true, idleMinutes: await idleTimeoutMinutes() }, { headers: { "Cache-Control": "no-store" } });
}
