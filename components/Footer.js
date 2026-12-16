import { BRAND, titled } from "@/lib/brand";
import Link from "next/link";
import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div>
          <div className={styles.brand}>
            {BRAND.first}<span>{BRAND.second}</span>
          </div>
          <p className={styles.tagline}>
            Community-driven travel guide to India's finest places.
          </p>
        </div>

        <nav className={styles.links}>
          <Link href="/">Explore the map</Link>
          <Link href="/recommend">Recommend a place</Link>
          <Link href="/guidelines">Community guidelines</Link>
        </nav>
      </div>

      <hr className={styles.divider} />

      <div className={styles.bottom}>
        <span>
          © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
        </span>
        <span className={styles.legal}>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
        </span>
      </div>
    </footer>
  );
}
