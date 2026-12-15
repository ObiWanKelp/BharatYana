import Link from "next/link";
import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div>
          <div className={styles.brand}>
            Truly<span>Indian</span>
          </div>
          <p className={styles.tagline}>
            Community-driven travel guide to India's finest places.
          </p>
        </div>

        <nav className={styles.links}>
          <Link href="/">Explore</Link>
        </nav>
      </div>

      <hr className={styles.divider} />

      <div className={styles.bottom}>
        <span>
          © {new Date().getFullYear()} TrulyIndian. All rights reserved.
        </span>
        <span>Made for Incredible India</span>
      </div>
    </footer>
  );
}
