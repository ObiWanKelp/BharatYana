"use client";
import { useState } from "react";
import Link from "next/link";
import styles from "../auth.module.css";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ busy: false, error: "", done: "" });

  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, error: "", done: "" });
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Something went wrong.");
      setState({ busy: false, error: "", done: data.message });
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1>Forgot your password?</h1>
          <p>Enter your email and we&apos;ll send you a link to choose a new one.</p>
        </div>
        {state.error && <div className="alert alert-error">{state.error}</div>}
        {state.done ? (
          <div className="alert alert-success">{state.done}</div>
        ) : (
          <form onSubmit={submit} className={styles.form}>
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <button type="submit" className={`btn btn-primary ${styles.submitBtn}`} disabled={state.busy}>
              {state.busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <p className={styles.footer}>
          <Link href="/login">Back to log in</Link>
        </p>
      </div>
    </div>
  );
}
