"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import styles from "./RareProgress.module.css";

const SEEN_KEY = "ti_rare_unlock_seen";

/**
 * Navbar pill showing progress towards unlocking rare places, and a one-time
 * celebration the first time a user has unlocked them.
 */
export default function RareProgress({ have, need, unlocked, isAdmin }) {
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    if (!unlocked || isAdmin) return;
    try {
      if (!localStorage.getItem(SEEN_KEY)) setCelebrate(true);
    } catch {}
  }, [unlocked, isAdmin]);

  function close() {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {}
    setCelebrate(false);
  }

  if (isAdmin) return null;

  return (
    <>
      {!unlocked ? (
        <Link href="/recommend" className={styles.pill} title={`${have} of ${need} approved recommendations to unlock rare places`}>
          <Icon name="lock" size={13} />
          <span className={styles.bar}>
            <span style={{ width: `${Math.min(100, (have / Math.max(1, need)) * 100)}%` }} />
          </span>
          <span>{have}/{need}</span>
        </Link>
      ) : (
        <span className={`${styles.pill} ${styles.unlocked}`} title="You can see rare places">
          <Icon name="star" size={13} filled /> Rare unlocked
        </span>
      )}

      {celebrate && (
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Rare places unlocked">
          <div className={styles.backdrop} onClick={close} />
          <div className={styles.card}>
            <div className={styles.burst} aria-hidden>
              {Array.from({ length: 12 }).map((_, i) => (
                <span key={i} style={{ transform: `rotate(${i * 30}deg)` }} />
              ))}
              <span className={styles.burstIcon}><Icon name="star" size={30} filled /></span>
            </div>
            <h2>Rare places unlocked</h2>
            <p>
              Thanks for giving back. You can now see the names, photos and exact locations of rare places.
              Please treat them gently and keep them that way.
            </p>
            <div className={styles.actions}>
              <Link href="/" className="btn btn-primary" onClick={close}>Explore the map</Link>
              <button type="button" className="btn btn-ghost" onClick={close}>Later</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
