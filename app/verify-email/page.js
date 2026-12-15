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
              ? `Thanks, ${user.name}. You can now recommend places, add photos and join discussions.`
              : "It may have expired or already been used. Log in and resend the link from your account page."}
          </p>
        </div>
        <Link href={user ? "/" : "/account"} className={`btn btn-primary ${styles.submitBtn}`}>
          {user ? "Start exploring" : "Go to my account"}
        </Link>
      </div>
    </div>
  );
}
