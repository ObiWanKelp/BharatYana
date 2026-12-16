// lib/email.js
// Sends transactional email (verification, password reset) through a Gmail
// account (SMTP with an app password), Brevo or Resend, whichever is set up,
// in that order. With none, emails are logged to the server console in
// development and skipped in production.
//
// Env, either:
//   GMAIL_USER          the Gmail address that sends, e.g. bharatyana.app@gmail.com
//   GMAIL_APP_PASSWORD  a 16-character app password for that account
//                       (Google Account → Security → 2-Step Verification → App passwords)
//   EMAIL_FROM          optional, e.g. "BharatYana <bharatyana.app@gmail.com>";
//                       with Gmail the address part must be GMAIL_USER
// or:
//   BREVO_API_KEY or RESEND_API_KEY, plus EMAIL_FROM (a sender verified with them)
// and:
//   APP_URL      e.g. https://bharatyana.vercel.app (used in links)

const gmailConfigured = () => Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

export function emailConfigured() {
  return (
    gmailConfigured() ||
    Boolean((process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) && process.env.EMAIL_FROM)
  );
}

// One SMTP connection setup per server instance.
let gmail = null;
async function gmailTransport() {
  if (!gmail) {
    const { default: nodemailer } = await import("nodemailer");
    gmail = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.GMAIL_USER.trim(),
        // Google shows app passwords in groups of four; spaces are optional.
        pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, ""),
      },
    });
  }
  return gmail;
}

/** EMAIL_DEV_LOG=1 prints emails to the console instead of sending (local testing). */
const devLog = () => process.env.EMAIL_DEV_LOG === "1";

/** Whether new accounts must confirm their email. Off until email can actually be sent. */
export function verificationEnabled() {
  return emailConfigured() || devLog();
}

/** Base URL for links in emails. Never taken from the request's Host header. */
export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_URL;
  return host ? `https://${host}` : "http://localhost:3000";
}

function parseFrom(from) {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from || "");
  return m ? { name: m[1] || BRAND.name, email: m[2] } : { name: BRAND.name, email: from };
}

export async function sendEmail({ to, subject, text, html }) {
  if (!emailConfigured()) {
    if (devLog() || process.env.NODE_ENV !== "production") {
      console.log(`\n[email:dev] to=${to}\nsubject: ${subject}\n${text}\n`);
    } else {
      console.warn("Email is not configured (set GMAIL_USER and GMAIL_APP_PASSWORD, or BREVO_API_KEY / RESEND_API_KEY and EMAIL_FROM).");
    }
    return { sent: false };
  }

  if (gmailConfigured()) {
    const user = process.env.GMAIL_USER.trim();
    // Gmail rewrites any other From address to the account's own, so use it.
    const name = process.env.EMAIL_FROM ? parseFrom(process.env.EMAIL_FROM).name : BRAND.name;
    try {
      const t = await gmailTransport();
      await t.sendMail({ from: { name, address: user }, to, subject, text, html });
      return { sent: true };
    } catch (e) {
      console.error("Email send failed (Gmail):", e?.responseCode || "", String(e?.message || e).slice(0, 300));
      gmail = null; // reconnect next time
      return { sent: false };
    }
  }

  const from = parseFrom(process.env.EMAIL_FROM);
  let res;
  if (process.env.BREVO_API_KEY) {
    res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: from, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
    });
  } else {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: `${from.name} <${from.email}>`, to: [to], subject, text, html }),
    });
  }
  if (!res.ok) {
    console.error("Email send failed:", res.status, (await res.text().catch(() => "")).slice(0, 300));
    return { sent: false };
  }
  return { sent: true };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Simple, warm HTML layout with one button. */
export function emailLayout({ heading, body, button, link, footer }) {
  return `<!doctype html><html><body style="margin:0;background:#F7F3EC;font-family:Inter,Arial,sans-serif;color:#2A2520">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFDF9;border:1px solid #E6DDCF;border-radius:14px;padding:28px">
<tr><td style="font-size:18px;font-weight:600">${esc(BRAND.first)}<span style="color:#B4582F">${esc(BRAND.second)}</span></td></tr>
<tr><td style="padding-top:18px;font-size:20px;font-weight:600">${esc(heading)}</td></tr>
<tr><td style="padding-top:10px;font-size:15px;line-height:1.55;color:#5C534A">${esc(body)}</td></tr>
<tr><td style="padding-top:22px"><a href="${esc(link)}" style="display:inline-block;background:#B4582F;color:#fff;text-decoration:none;padding:11px 20px;border-radius:999px;font-weight:600;font-size:14px">${esc(button)}</a></td></tr>
<tr><td style="padding-top:18px;font-size:12px;line-height:1.5;color:#8A8077">${esc(footer)}<br><br>If the button doesn't work, paste this link into your browser:<br><span style="word-break:break-all">${esc(link)}</span></td></tr>
</table></td></tr></table></body></html>`;
}

import { BRAND, titled } from "@/lib/brand";