import { cookies } from "next/headers";
import { OAuth2Client } from "google-auth-library";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

export async function POST(req) {
  const limited = await rateLimit(req, "google", LIMITS.google());
  if (limited) return limited;

  await connectDB();

  try {
    const { credential } = await req.json().catch(() => ({}));

    if (!credential) {
      return Response.json(
        { message: "Missing Google credential" },
        { status: 400 },
      );
    }

    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload?.email_verified) {
      return Response.json(
        { message: "Google email not verified." },
        { status: 400 },
      );
    }

    let user = await User.findOne({ email: payload.email });

    if (!user) {
      user = await User.create({
        name: payload.name,
        email: payload.email,
        provider: "google",
        googleId: payload.sub,
        picture: payload.picture,
        pictureSource: payload.picture ? "google" : undefined,
      });
    } else {
      let changed = false;

      if (!user.googleId) {
        user.googleId = payload.sub;
        changed = true;
      }

      if (user.provider !== "google") {
        user.provider = "google";
        changed = true;
      }

      // Keep a picture the user uploaded, and don't restore one an admin removed.
      if (
        payload.picture &&
        user.pictureSource !== "upload" &&
        !user.pictureRemoved &&
        user.picture !== payload.picture
      ) {
        user.picture = payload.picture;
        user.pictureSource = "google";
        changed = true;
      }

      if (changed) {
        await user.save();
      }
    }

    const token = createSessionToken(user);

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions);

    return Response.json({
      message: "Google login successful",
      user: {
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Google auth failed:", error.message);
    return Response.json(
      { message: "Google authentication failed" },
      { status: 401 },
    );
  }
}
