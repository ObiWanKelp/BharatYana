// app/api/auth/login/route.js
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { comparePassword } from "@/lib/auth";
import { startSession } from "@/lib/session";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { verificationEnabled } from "@/lib/email";

// Constant-time dummy bcrypt hash used to prevent user enumeration
// via timing attacks when a user doesn't exist or has no local password.
const DUMMY_HASH =
  "$2a$10$46YN/tjarx48eg0mxCTEM.BdTNm0V47WxFTGN2/Xw2grRGbImJ8ry";

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  // Per-IP and per-account limits slow down password guessing.
  const limited = await rateLimit(req, "login", LIMITS.login(email));
  if (limited) return limited;

  await connectDB();

  if (!email || !password || password.length > 128) {
    return Response.json({ message: "Missing fields" }, { status: 400 });
  }

  // password has select:false on the schema, so we explicitly ask for it here
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    "+password",
  );

  if (!user || !user.password) {
    // Prevent timing attacks by always doing a bcrypt comparison,
    // even if the user doesn't exist or has no local password.
    await comparePassword(password, DUMMY_HASH);

    return Response.json({ message: "Invalid credentials" }, { status: 400 });
  }

  const valid = await comparePassword(password, user.password);

  if (!valid) {
    return Response.json({ message: "Invalid credentials" }, { status: 400 });
  }

  // Accounts made while email verification is on can't log in until the
  // link in the confirmation email has been opened.
  if (user.emailVerified === false && verificationEnabled()) {
    return Response.json(
      { code: "EMAIL_UNVERIFIED", message: "Confirm your email first. Open the link we sent to " + user.email + "." },
      { status: 403 },
    );
  }

  await startSession(user, req);

  return Response.json({
    message: "Login successful",
    user: { name: user.name, email: user.email, role: user.role },
  });
}
