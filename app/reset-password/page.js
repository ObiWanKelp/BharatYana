"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import styles from "../auth.module.css";

function ResetForm() {
  const token = useSearchParams().get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState({ busy: false, error: "", done: "" });

  async function submit(e) {
    e.preventDefault();
    if (password !== confirm) return setState({ busy: false, error: "The passwords don't match.", done: "" });
    setState({ busy: true, error: "", done: "" });
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Something went wrong.");
      setState({ busy: false, error: "", done: data.message });
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  }

  if (!token) return <div className="alert alert-error">This link is missing its code. Ask for a new one.</div>;
  return (
    <>
      {state.error && <div className="alert alert-error">{state.error}</div>}
      {state.done ? (
        <>
          <div className="alert alert-success">{state.done}</div>
          <Link href="/login" className={`btn btn-primary ${styles.submitBtn}`}>Log in</Link>
        </>
      ) : (
        <form onSubmit={submit} className={styles.form}>
          <div className="form-group">
            <label htmlFor="pw">New password</label>
            <input id="pw" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="pw2">Confirm it</label>
            <input id="pw2" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <button type="submit" className={`btn btn-primary ${styles.submitBtn}`} disabled={state.busy}>
            {state.busy ? "Saving…" : "Set new password"}
          </button>
        </form>
      )}
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1>Choose a new password</h1>
          <p>At least 8 characters. This signs you out on every device.</p>
        </div>
        <Suspense>
          <ResetForm />
        </Suspense>
      </div>
    </div>
  );
}
