"use client";
import { BRAND, titled } from "@/lib/brand";
import { Suspense, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import styles from "../auth.module.css";
import Icon from "@/components/Icon";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [notice, setNotice] = useState(
    params.get("verified") === "1" ? "Your email is confirmed. Log in to get started." : "",
  );
  const [loading, setLoading] = useState(false);

  async function resend() {
    setError("");
    const res = await fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.email }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setUnverified(false);
      setNotice(data.message);
    } else setError(data.message || "Couldn't send the link. Try again in a while.");
  }

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setUnverified(false);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        setUnverified(data.code === "EMAIL_UNVERIFIED");
        setError(
          data.message || "Login failed. Please check your credentials.",
        );
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.icon}><Icon name="compass" size={30} strokeWidth={1.4} /></div>
          <h1>Welcome back</h1>
          <p>Sign in to your {BRAND.name} account</p>
        </div>

        {notice && <div className="alert alert-success">{notice}</div>}
        {error && (
          <div className="alert alert-error">
            {error}
            {unverified && (
              <>
                {" "}
                <button type="button" className={styles.inlineLink} onClick={resend}>
                  Send the link again
                </button>
              </>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              required
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            className={`btn btn-primary ${styles.submitBtn}`}
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
          <p style={{ marginTop: "0.75rem", textAlign: "center", fontSize: "0.85rem" }}>
            <a href="/forgot-password">Forgot your password?</a>
          </p>
        </form>

        <div style={{ margin: "1.5rem 0", textAlign: "center" }}>
          <p style={{ marginBottom: "1rem", color: "#666" }}>or</p>

          <GoogleLogin
            onSuccess={async (credentialResponse) => {
              setError("");

              try {
                const res = await fetch("/api/auth/google", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    credential: credentialResponse.credential,
                  }),
                });

                const data = await res.json();

                if (!res.ok) {
                  setError(data.message || "Google sign-in failed.");
                  return;
                }

                router.push("/");
                router.refresh();
              } catch {
                setError("Google sign-in failed.");
              }
            }}
            onError={() => {
              setError("Google sign-in failed.");
            }}
          />
        </div>

        <p className={styles.footer}>
          Don&apos;t have an account? <Link href="/register">Create one</Link>
        </p>
      </div>
    </div>
  );
}
