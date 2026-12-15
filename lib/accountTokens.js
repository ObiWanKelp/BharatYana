// lib/accountTokens.js
// One-time links for email verification and password reset. The link holds a
// random token; only its sha256 hash is stored, with an expiry.
import { BRAND, titled } from "@/lib/brand";
import crypto from "crypto";
import User from "@/models/User";
import { sendEmail, emailLayout, appUrl } from "@/lib/email";

const hash = (t) => crypto.createHash("sha256").update(t).digest("hex");
const newToken = () => crypto.randomBytes(32).toString("base64url");

export async function sendVerificationEmail(user) {
  const token = newToken();
  await User.updateOne(
    { _id: user._id },
    { $set: { verifyTokenHash: hash(token), verifyTokenExpires: new Date(Date.now() + 48 * 3600 * 1000) } },
  );
  const link = `${appUrl()}/verify-email?token=${token}`;
  return sendEmail({
    to: user.email,
    subject: `Confirm your email for ${BRAND.name}`,
    text: `Hi ${user.name},\n\nConfirm your email to start recommending places and joining discussions:\n${link}\n\nThis link works for 48 hours. If you didn't sign up, ignore this email.`,
    html: emailLayout({
      heading: `Welcome, ${user.name}`,
      body: "Confirm your email to start recommending places, adding photos and joining discussions.",
      button: "Confirm my email",
      link,
      footer: `This link works for 48 hours. If you didn't sign up for ${BRAND.name}, you can ignore this email.`,
    }),
  });
}

/** Returns the user whose verification token this is, and marks them verified. */
export async function consumeVerificationToken(token) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  const user = await User.findOne({ verifyTokenHash: hash(token), verifyTokenExpires: { $gt: new Date() } });
  if (!user) return null;
  user.emailVerified = true;
  user.verifyTokenHash = undefined;
  user.verifyTokenExpires = undefined;
  await user.save();
  return user;
}

export async function sendPasswordResetEmail(user) {
  const token = newToken();
  await User.updateOne(
    { _id: user._id },
    { $set: { resetTokenHash: hash(token), resetTokenExpires: new Date(Date.now() + 3600 * 1000) } },
  );
  const link = `${appUrl()}/reset-password?token=${token}`;
  return sendEmail({
    to: user.email,
    subject: `Reset your ${BRAND.name} password`,
    text: `Hi ${user.name},\n\nReset your password here:\n${link}\n\nThis link works for 1 hour. If you didn't ask for this, ignore this email; your password won't change.`,
    html: emailLayout({
      heading: "Reset your password",
      body: `Hi ${user.name}, someone (hopefully you) asked to reset the password for this account.`,
      button: "Choose a new password",
      link,
      footer: "This link works for 1 hour. If you didn't ask for this, ignore this email; your password won't change.",
    }),
  });
}

export async function findUserByResetToken(token) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  return User.findOne({ resetTokenHash: hash(token), resetTokenExpires: { $gt: new Date() } }).select("+password");
}
