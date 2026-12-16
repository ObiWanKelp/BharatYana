import Link from "next/link";
import { titled } from "@/lib/brand";
import styles from "./not-found.module.css";

export const metadata = { title: titled("Page not found") };

export default function NotFound() {
  return (
    <section className={styles.wrap}>
      <div className={styles.panel}>
        <p className={styles.code} aria-hidden>404</p>
        <h1 className={styles.title}>This place isn&apos;t on the map</h1>
        <p className={styles.text}>
          The page may have moved, been removed by the person who shared it, or the link may have a typo.
        </p>
        <div className={styles.actions}>
          <Link href="/" className={`btn ${styles.primary}`}>Back to the map</Link>
          <Link href="/#places" className={`btn ${styles.ghost}`}>Browse by state</Link>
        </div>
      </div>
    </section>
  );
}
