// lib/auth.js
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;
const COOKIE_NAME = "ti_session";
const SESSION_DAYS = 7;

if (!JWT_SECRET) {
  throw new Error("Missing JWT_SECRET in environment variables");
}
if (JWT_SECRET.length < 32 && process.env.NODE_ENV === "production") {
  console.warn("JWT_SECRET is shorter than 32 characters; use a long random value.");
}

/* ---------- passwords ---------- */

export async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

export async function comparePassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

/* ---------- session tokens ----------
   Kept deliberately simple: one signed token containing just enough
   to identify the user and check their role. No refresh tokens, no
   sessions table — if you outgrow this, that's when next-auth earns
   its complexity.
*/

export function createSessionToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: `${SESSION_DAYS}d`, algorithm: "HS256" },
  );
}

export function verifySessionToken(token) {
  try {
    // Pin the algorithm so a token signed any other way is rejected.
    return jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }); // { id, email, role, iat, exp }
  } catch {
    return null;
  }
}

/* ---------- cookie helpers (App Router) ----------
   Use these inside Route Handlers, e.g.:
     import { cookies } from "next/headers";
     cookies().set(...)
   We just centralize the name + options here so they stay consistent.
*/

export const SESSION_COOKIE = COOKIE_NAME;

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION_DAYS * 24 * 60 * 60, // seconds
};
