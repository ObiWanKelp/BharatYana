// POST /api/auth/verify-email          resend the confirmation link (logged in)
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import User from "@/models/User";
import { sendVerificationEmail } from "@/lib/accountTokens";

export async function POST(req) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ message: "Log in first." }, { status: 401 });
  const limited = await rateLimit(req, "email", LIMITS.email(me.email));
  if (limited) return limited;
  await connectDB();
  const user = await User.findById(me.id).select("name email emailVerified");
  if (!user) return Response.json({ message: "Account not found." }, { status: 404 });
  if (user.emailVerified !== false) return Response.json({ message: "Your email is already confirmed." });
  await sendVerificationEmail(user);
  return Response.json({ message: `We've sent a new link to ${user.email}.` });
}
