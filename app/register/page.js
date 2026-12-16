"use client";
import { BRAND, titled } from "@/lib/brand";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "../auth.module.css";
import { GoogleLogin } from "@react-oauth/google";
import Icon from "@/components/Icon";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Registration failed. Please try again.");
      } else if (data.verify) {
        setDone(`We've sent a confirmation link to ${form.email}. Open it to confirm your email, then log in. Check your spam folder if it isn't there in a few minutes.`);
      } else {
        router.push("/login");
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
          <h1>Join the community</h1>
          <p>Create your {BRAND.name} account</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {done && (
          <div className="alert alert-success">
            {done} <a href="/login">Go to log in</a>
          </div>
        )}

        {!done && (
        <>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Name</label>
            <input
              id="name"
              name="name"
              type="text"
              value={form.name}
              onChange={handleChange}
              required
              autoComplete="name"
              placeholder="Your full name"
            />
          </div>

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
              autoComplete="new-password"
              placeholder="Create a strong password"
              minLength={6}
            />
          </div>

          <button
            type="submit"
            className={`btn btn-primary ${styles.submitBtn}`}
            disabled={loading}
          >
            {loading ? "Creating account…" : "Create account"}
          </button>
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
                  setError(data.message || "Google authentication failed.");
                  return;
                }

                router.push("/");
                router.refresh();
              } catch {
                setError("Google authentication failed.");
              }
            }}
            onError={() => {
              setError("Google authentication failed.");
            }}
          />
        </div>
        </>
        )}

        <p className={styles.footer}>
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
