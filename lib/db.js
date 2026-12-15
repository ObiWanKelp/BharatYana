// lib/db.js
import mongoose from "mongoose";

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error("Missing MONGO_URI in environment variables");
}

// On Vercel, serverless functions can reuse the global scope between
// invocations on a warm container. Caching the connection on `global`
// stops you from opening a new MongoDB connection on every request,
// which is what crashes free-tier Atlas clusters under load.
// (Your old db.js called process.exit(1) on failure — that's fine for a
// long-running Express server, but on Vercel it would kill the whole
// serverless function process. We just throw/log instead.)
let cached = global._mongoose;

if (!cached) {
  cached = global._mongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGO_URI, {
        bufferCommands: false,
      })
      .then((mongooseInstance) => {
        console.log("MongoDB connected");
        return mongooseInstance;
      })
      .catch((err) => {
        console.error("MongoDB connection error:", err);
        cached.promise = null; // allow retry on next request
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
