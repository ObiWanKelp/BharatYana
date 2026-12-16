"use client";
// "Delete my account": explains what goes and what stays, then asks for the
// confirmation phrase (and the password for email/password accounts).
import { useState } from "react";
import styles from "./AccountSecurity.module.css";

const PHRASE = "delete my account";

export default function DeleteAccount({ needsPassword }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm, ...(needsPassword && { password }) }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setError(data.message || "Couldn't delete the account. Try again.");
    window.location.href = "/?account=deleted";
  }

  if (!open) {
    return (
      <div className={`${styles.row} ${styles.dangerRow}`}>
        <div>
          <strong>Delete account</strong>
          <span>Removes your account and everything personal in it. This can&apos;t be undone.</span>
        </div>
        <button type="button" className={`btn btn-ghost ${styles.dangerBtn}`} onClick={() => setOpen(true)}>
          Delete my account
        </button>
      </div>
    );
  }

  return (
    <form className={`${styles.row} ${styles.dangerRow} ${styles.deleteForm}`} onSubmit={submit}>
      <div>
        <strong>Delete your account for good?</strong>
        <span>
          Your login, profile, photos, comments, tips, ratings, and saved and visited lists are deleted. Places you
          recommended stay on the map without your name, so other travellers&apos; photos and comments on them aren&apos;t lost.
          To remove a place too, delete it from its page first.
        </span>
      </div>
      {needsPassword && (
        <label className={styles.deleteField}>
          <span>Your password</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
      )}
      <label className={styles.deleteField}>
        <span>Type &ldquo;{PHRASE}&rdquo; to confirm</span>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" required />
      </label>
      {error && <p className={styles.deleteError} role="alert">{error}</p>}
      <div className={styles.deleteActions}>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
          Keep my account
        </button>
        <button
          type="submit"
          className={`btn ${styles.dangerSolid}`}
          disabled={busy || confirm.trim().toLowerCase() !== PHRASE || (needsPassword && !password)}
        >
          {busy ? "Deleting…" : "Delete my account"}
        </button>
      </div>
    </form>
  );
}
