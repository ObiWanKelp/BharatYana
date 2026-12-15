// POST /api/auth/reset-password { token, password }
// Sets the new password and signs the account out everywhere.
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { hashPassword } from "@/lib/auth";
import { findUserByResetToken } from "@/lib/accountTokens";
import { endAllSessions } from "@/lib/session";

export async function POST(req) {
  const limited = await rateLimit(req, "login", LIMITS.login());
  if (limited) return limited;
  const body = await req.json().catch(() => ({}));
  const password = typeof body?.password === "string" ? body.password : "";
  if (password.length < 8) return Response.json({ message: "Password must be at least 8 characters." }, { status: 400 });
  if (password.length > 128) return Response.json({ message: "Password must be at most 128 characters." }, { status: 400 });

  await connectDB();
  const user = await findUserByResetToken(body?.token);
  if (!user) return Response.json({ message: "This link has expired or was already used. Ask for a new one." }, { status: 400 });

  user.password = await hashPassword(password);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  // The reset link proves they own the inbox.
  if (user.emailVerified === false) user.emailVerified = true;
  await user.save();
  await endAllSessions(user._id);
  return Response.json({ message: "Password changed. You can log in now." });
}
