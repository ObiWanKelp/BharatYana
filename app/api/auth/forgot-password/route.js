// POST /api/auth/forgot-password { email }
// Always answers the same way, so it can't be used to find out who has an account.
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import User from "@/models/User";
import { sendPasswordResetEmail } from "@/lib/accountTokens";
import { emailConfigured } from "@/lib/email";

const SAME = { message: "If there's an account with that email, we've sent a link to reset the password." };

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
  const limited = await rateLimit(req, "email", LIMITS.email(email));
  if (limited) return limited;
  if (!email) return Response.json({ message: "Enter your email." }, { status: 400 });
  if (!emailConfigured() && process.env.EMAIL_DEV_LOG !== "1") {
    return Response.json({ message: "Password reset isn't available yet. Please contact us." }, { status: 503 });
  }

  await connectDB();
  const user = await User.findOne({ email }).select("name email +password");
  // Google-only accounts have no password to reset; they sign in with Google.
  if (user?.password) {
    await sendPasswordResetEmail(user).catch((e) => console.error("Reset email failed:", e.message));
  }
  return Response.json(SAME);
}
