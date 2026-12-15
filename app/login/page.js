"use client";
import { BRAND, titled } from "@/lib/brand";
import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "../auth.module.css";
import Icon from "@/components/Icon";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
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

        {error && <div className="alert alert-error">{error}</div>}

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
