import { BRAND, titled } from "@/lib/brand";
import Link from "next/link";
import { connectDB } from "@/lib/db";
import { consumeVerificationToken } from "@/lib/accountTokens";
import styles from "../auth.module.css";

export const metadata = { title: titled("Confirm your email"), robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({ searchParams }) {
  const { token } = await searchParams;
  await connectDB();
  const user = await consumeVerificationToken(token);

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1>{user ? "Email confirmed" : "This link didn't work"}</h1>
          <p>
            {user
              ? `Thanks, ${user.name}. Log in to start recommending places, adding photos and joining discussions.`
              : "It may have expired or already been used. Try logging in: if your email still needs confirming, you can ask for a new link there."}
          </p>
        </div>
        <Link href={user ? "/login?verified=1" : "/login"} className={`btn btn-primary ${styles.submitBtn}`}>
          {user ? "Log in" : "Go to log in"}
        </Link>
      </div>
    </div>
  );
}
