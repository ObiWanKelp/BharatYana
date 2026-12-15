// lib/security/rateLimit.js
//
// Fixed-window rate limiting stored in MongoDB, so it works across Vercel's
// serverless instances without adding another service. Each hit is one atomic
// upsert; old windows are removed automatically by a TTL index.
//
// If traffic ever outgrows this, swap the body of `hit()` for Upstash Redis;
// the call sites stay the same.
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";

const schema = new mongoose.Schema(
  {
    _id: String, // "<bucket>:<who>:<window start>"
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, expires: 0 }, // TTL: Mongo deletes the doc after this time
  },
  { versionKey: false },
);
const RateLimit = mongoose.models.RateLimit || mongoose.model("RateLimit", schema);

/** Best-effort client IP. On Vercel, x-forwarded-for is set by the edge. */
export function clientIp(req) {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

async function hit(key, windowSec) {
  const now = Date.now();
  const start = Math.floor(now / (windowSec * 1000)) * windowSec * 1000;
  const doc = await RateLimit.findOneAndUpdate(
    { _id: `${key}:${start}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(start + windowSec * 1000) } },
    { upsert: true, new: true, lean: true },
  );
  return { count: doc.count, retryAfter: Math.ceil((start + windowSec * 1000 - now) / 1000) };
}

/**
 * Check one or more limits. Returns a 429 Response when any is exceeded,
 * otherwise null. Fails open (returns null) if the database is unreachable,
 * so a rate-limit hiccup never takes the site down.
 *
 *   const limited = await rateLimit(req, "comment", [
 *     { by: user.id, limit: 10, windowSec: 60 },
 *   ]);
 *   if (limited) return limited;
 *
 * `by` defaults to the client IP.
 */
export async function rateLimit(req, bucket, rules) {
  try {
    await connectDB();
    for (const rule of rules) {
      const who = rule.by ? String(rule.by).toLowerCase() : clientIp(req);
      const { count, retryAfter } = await hit(`${bucket}:${who}`, rule.windowSec);
      if (count > rule.limit) {
        return Response.json(
          { message: "Too many requests. Please slow down and try again shortly." },
          { status: 429, headers: { "Retry-After": String(retryAfter) } },
        );
      }
    }
  } catch (err) {
    console.error("rate limit check failed", err?.message);
  }
  return null;
}

// Shared presets so limits are consistent across routes.
export const LIMITS = {
  login: (email) => [
    { limit: 10, windowSec: 15 * 60 },
    ...(email ? [{ by: `email:${email}`, limit: 5, windowSec: 15 * 60 }] : []),
  ],
  register: () => [{ limit: 5, windowSec: 60 * 60 }],
  google: () => [{ limit: 20, windowSec: 15 * 60 }],
  interaction: (userId) => [{ by: userId, limit: 60, windowSec: 60 }],
  comment: (userId) => [
    { by: userId, limit: 8, windowSec: 60 },
    { by: userId, limit: 100, windowSec: 24 * 60 * 60 },
  ],
  submission: (userId) => [
    { by: userId, limit: 10, windowSec: 60 * 60 },
    { by: userId, limit: 30, windowSec: 24 * 60 * 60 },
  ],
  photo: (userId) => [
    { by: userId, limit: 20, windowSec: 60 * 60 },
    { by: userId, limit: 60, windowSec: 24 * 60 * 60 },
  ],
  report: (userId) => [
    { by: userId, limit: 10, windowSec: 60 * 60 },
    { by: userId, limit: 40, windowSec: 24 * 60 * 60 },
  ],
  // Emails we send on someone's behalf: per IP and per address.
  email: (address) => [
    { limit: 5, windowSec: 60 * 60 },
    ...(address ? [{ by: `email:${address}`, limit: 3, windowSec: 60 * 60 }] : []),
  ],
  publicRead: () => [{ limit: 120, windowSec: 60 }],
  admin: (userId) => [{ by: userId, limit: 120, windowSec: 60 }],
};
