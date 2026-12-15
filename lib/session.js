// lib/session.js
// Server-side sessions: create on login, check on every request (cached for
// a few seconds per server instance), delete on logout.
import crypto from "crypto";
import { cookies } from "next/headers";
import { connectDB } from "@/lib/db";
import Session from "@/models/Session";
import User from "@/models/User";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions, SESSION_MAX_AGE_MS } from "@/lib/auth";

// sid -> { ok, verified, at }. Other server instances notice a logout within CACHE_MS.
const cache = new Map();
const CACHE_MS = 20_000;

/** Creates a session for `user` and sets the cookie. Use inside route handlers. */
export async function startSession(user, req) {
  await connectDB();
  const sid = crypto.randomBytes(32).toString("hex");
  await Session.create({
    _id: sid,
    user: user._id,
    expiresAt: new Date(Date.now() + SESSION_MAX_AGE_MS),
    userAgent: (req?.headers?.get("user-agent") || "").slice(0, 200),
  });
  const token = createSessionToken(user, sid);
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions);
  return sid;
}

/** Ends one session (this browser). */
export async function endSession(sid) {
  if (!sid) return;
  cache.delete(sid);
  await connectDB();
  await Session.deleteOne({ _id: sid });
}

/** Ends every session of a user (log out everywhere, password reset). */
export async function endAllSessions(userId, { except } = {}) {
  await connectDB();
  const rows = await Session.find({ user: userId }).select("_id").lean();
  for (const r of rows) if (r._id !== except) cache.delete(r._id);
  await Session.deleteMany({ user: userId, ...(except && { _id: { $ne: except } }) });
}

/** Is this session still live? Returns { ok, verified }. */
export async function checkSession(sid, userId) {
  if (!sid) return { ok: false };
  const hit = cache.get(sid);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  await connectDB();
  const [row, user] = await Promise.all([
    Session.findById(sid).select("user expiresAt").lean(),
    User.findById(userId).select("emailVerified").lean(),
  ]);
  const ok = Boolean(row && user && String(row.user) === String(userId) && row.expiresAt > new Date());
  const entry = { ok, verified: user?.emailVerified !== false, at: Date.now() };
  cache.set(sid, entry);
  if (cache.size > 5000) cache.delete(cache.keys().next().value);
  return entry;
}

/** Forget the cached state for a user's sessions (after verifying their email). */
export function refreshUserSessions(sids) {
  for (const sid of sids) cache.delete(sid);
}
