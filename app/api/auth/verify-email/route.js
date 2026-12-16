// POST /api/auth/verify-email   resend the confirmation link.
// Logged in: for the current account. Logged out: body { email } from the
// login page. The logged-out reply is the same whether or not the address
// has an account, so it can't be used to find out who is registered.
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import User from "@/models/User";
import { sendVerificationEmail } from "@/lib/accountTokens";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req) {
  const me = await getCurrentUser();
  if (me) {
    const limited = await rateLimit(req, "email", LIMITS.email(me.email));
    if (limited) return limited;
    await connectDB();
    const user = await User.findById(me.id).select("name email emailVerified");
    if (!user) return Response.json({ message: "Account not found." }, { status: 404 });
    if (user.emailVerified !== false) return Response.json({ message: "Your email is already confirmed." });
    await sendVerificationEmail(user);
    return Response.json({ message: `We've sent a new link to ${user.email}.` });
  }

  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return Response.json({ message: "Enter the email you signed up with." }, { status: 400 });
  }
  const limited = await rateLimit(req, "email", LIMITS.email(email));
  if (limited) return limited;
  await connectDB();
  const user = await User.findOne({ email }).select("name email emailVerified");
  if (user && user.emailVerified === false) {
    await sendVerificationEmail(user).catch((e) => console.error("Verification email failed:", e.message));
  }
  return Response.json({ message: `If ${email} has an account waiting for confirmation, a new link is on its way.` });
}
