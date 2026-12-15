// app/api/auth/logout/route.js
// POST            ends this browser's session
// POST { all: true } ends every session of this account ("log out everywhere")
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { endSession, endAllSessions } from "@/lib/session";

export async function POST(req) {
  const cookieStore = await cookies();
  const payload = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value || "");
  const body = await req.json().catch(() => ({}));
  if (payload?.sid) {
    if (body?.all) await endAllSessions(payload.id);
    else await endSession(payload.sid);
  }
  cookieStore.delete(SESSION_COOKIE);
  return Response.json({ message: "Logged out" });
}
