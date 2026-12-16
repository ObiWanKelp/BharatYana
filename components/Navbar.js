import { BRAND, titled } from "@/lib/brand";
import Link from "next/link";
import { connectDB } from "@/lib/db";
import { getViewer } from "@/lib/places/visibility";
import { getCurrentUser } from "@/lib/getCurrentUser";
import RareProgress from "./RareProgress";
import LogoutButton from "./LogoutButton";
import styles from "./Navbar.module.css";

export default async function Navbar() {
  // The navbar must never take a page down: fall back to the session token
  // alone if the database is unreachable.
  let viewer;
  try {
    await connectDB();
    viewer = await getViewer();
  } catch {
    const u = await getCurrentUser();
    viewer = { user: u, isAdmin: false, rareUnlocked: false, contributions: 0, required: 3 };
  }
  const user = viewer.user;

  return (
    <nav className={styles.nav}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          {BRAND.first}<span>{BRAND.second}</span>
        </Link>

        <ul className={styles.links}>
          <li className={styles.desktopOnly}>
            <Link href="/">Home</Link>
          </li>

          {!user && (
            <>
              <li>
                <Link href="/login">Login</Link>
              </li>
              <li>
                <Link href="/register">Register</Link>
              </li>
            </>
          )}

          <li>
            <Link href="/recommend" className={styles.cta}>
              <span className={styles.ctaLong}>Recommend a place</span>
              <span className={styles.ctaShort}>Recommend</span>
            </Link>
          </li>

          {user && (
            <>
              {user.emailVerified === false ? (
                <li>
                  <Link href="/account" className={styles.verifyPill}>Confirm email</Link>
                </li>
              ) : viewer.isAdmin ? null : (
              <li>
                <RareProgress
                  have={viewer.contributions ?? 0}
                  need={viewer.required}
                  unlocked={viewer.rareUnlocked}
                  isAdmin={viewer.isAdmin}
                />
              </li>
              )}
              <li>
                <Link href={`/travellers/${user.id}`}>Profile</Link>
              </li>
              <li className={styles.desktopOnly}>
                <Link href="/account">Account</Link>
              </li>
              {viewer.isAdmin && (
                <li>
                  <Link href="/admin" className={styles.adminBadge}>
                    Admin
                  </Link>
                </li>
              )}
              <li className={styles.desktopOnly}>
                <LogoutButton />
              </li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}
