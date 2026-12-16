"use client";
import Link from "next/link";
import styles from "./not-found.module.css";

export default function Error({ reset }) {
  return (
    <section className={styles.wrap}>
      <div className={styles.panel}>
        <h1 className={styles.title}>Something went wrong on our side</h1>
        <p className={styles.text}>Try again in a moment. If it keeps happening, use the Report button or come back later.</p>
        <div className={styles.actions}>
          <button type="button" className={`btn ${styles.primary}`} onClick={() => reset()}>Try again</button>
          <Link href="/" className={`btn ${styles.ghost}`}>Back to the map</Link>
        </div>
      </div>
    </section>
  );
}
