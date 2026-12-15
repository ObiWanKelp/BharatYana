// app/api/auth/register/route.js
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { hashPassword } from "@/lib/auth";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";

export async function POST(req) {
  const limited = await rateLimit(req, "register", LIMITS.register());
  if (limited) return limited;

  await connectDB();
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!name || !email || !password) {
    return Response.json({ message: "Missing fields" }, { status: 400 });
  }
  if (!emailRegex.test(email)) {
    return Response.json(
      { message: "Invalid email address." },
      { status: 400 },
    );
  }
  if (name.length > 100 || email.length > 254) {
    return Response.json({ message: "Name or email is too long." }, { status: 400 });
  }
  // bcrypt only uses the first 72 bytes; cap length to avoid slow-hash abuse.
  if (password.length > 128) {
    return Response.json({ message: "Password must be at most 128 characters" }, { status: 400 });
  }
  if (password.length < 8) {
    return Response.json(
      { message: "Password must be at least 8 characters" },
      { status: 400 },
    );
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return Response.json(
      { message: "An account with this email already exists." },
      { status: 409 },
    );
  }

  const hashed = await hashPassword(password);

  await User.create({ name, email: email.toLowerCase(), password: hashed });

  return Response.json({ message: "User registered" });
}
