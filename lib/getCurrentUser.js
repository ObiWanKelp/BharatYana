import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "./auth";

export async function getCurrentUser() {
  const cookieStore = await cookies();

  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload?.sid) return null; // tokens from before server-side sessions

  // The signature alone isn't enough: the session must still exist, so a
  // logged-out (or stolen and revoked) cookie stops working.
  const { checkSession } = await import("./session");
  const s = await checkSession(payload.sid, payload.id).catch(() => ({ ok: false }));
  if (!s.ok) return null;
  return { ...payload, emailVerified: s.verified };
}

/** Response for actions that need a verified email address. */
export function unverifiedResponse() {
  return Response.json(
    { message: "Please verify your email first. Check your inbox, or resend the link from your account page.", code: "EMAIL_UNVERIFIED" },
    { status: 403 },
  );
}

// Admin rights are re-checked against the database on every admin action, so
// removing someone's admin role takes effect immediately rather than when
// their 7-day session token expires.
export async function isAdmin(user) {
  if (!user || user.role !== "admin") return false;
  const { connectDB } = await import("./db");
  const { default: User } = await import("@/models/User");
  await connectDB();
  const fresh = await User.findById(user.id).select("role").lean();
  return fresh?.role === "admin";
}

export async function requireAdmin() {
  const user = await getCurrentUser();

  if (!user) {
    return new Response(JSON.stringify({ message: "Not logged in" }), {
      status: 401,
    });
  }

  if (!(await isAdmin(user))) {
    return new Response(JSON.stringify({ message: "Admins only" }), {
      status: 403,
    });
  }

  return null;
}
