"use client";
import { useState } from "react";
import styles from "./AccountSecurity.module.css";

/** Email confirmation banner (when needed) and "log out of all devices". */
export function VerifyEmailNotice({ email }) {
  const [state, setState] = useState({ busy: false, msg: "" });
  async function resend() {
    setState({ busy: true, msg: "" });
    const res = await fetch("/api/auth/verify-email", { method: "POST" }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setState({ busy: false, msg: data.message || "Couldn't send the email. Try again in a bit." });
  }
  return (
    <div className={styles.notice} role="status">
      <strong>Confirm your email to start posting.</strong>
      <span>
        We sent a link to {email}. Until you open it you can browse, but not recommend places, add photos or comment.
      </span>
      {state.msg ? (
        <em>{state.msg}</em>
      ) : (
        <button type="button" className={styles.link} onClick={resend} disabled={state.busy}>
          {state.busy ? "Sending…" : "Resend the link"}
        </button>
      )}
    </div>
  );
}

export function LogoutEverywhere() {
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!window.confirm("Log out on every device, including this one?")) return;
    setBusy(true);
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => null);
    window.location.href = "/login";
  }
  return (
    <div className={styles.row}>
      <div>
        <strong>Signed in somewhere you don&apos;t recognise?</strong>
        <span>This signs you out on every phone and computer.</span>
      </div>
      <button type="button" className="btn btn-ghost" onClick={go} disabled={busy}>
        {busy ? "Logging out…" : "Log out of all devices"}
      </button>
    </div>
  );
}
