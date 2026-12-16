"use client";
import CategoryTag from "@/components/categories/CategoryTag";
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import styles from "./PlacesCarousel.module.css";

const LABEL = { popular: "Popular", underrated: "Underrated", rare: "Rare" };

/** Horizontal, snap-scrolling carousel of places. */
export default function PlacesCarousel({ places, onLockedClick, emptyText }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = () => {
    const el = track.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft < 8,
      end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8,
    });
  };
  useEffect(update, [places]);

  const scroll = (dir) => {
    const el = track.current;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  if (!places.length) {
    return <div className={styles.empty}>{emptyText}</div>;
  }

  return (
    <div className={styles.wrap}>
      <button type="button" className={`${styles.arrow} ${styles.left}`} onClick={() => scroll(-1)} disabled={edges.start} aria-label="Previous">
        ←
      </button>
      <ul ref={track} className={styles.track} onScroll={update}>
        {places.map((p, i) => (
          <li key={p.id} className={styles.item} style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}>
            {p.locked ? (
              <button type="button" className={`${styles.card} ${styles.lockedCard}`} onClick={() => onLockedClick?.(p)}>
                <div className={styles.media}>
                  <div className={styles.lockArt}>
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                  </div>
                </div>
                <div className={styles.body}>
                  <span className="pill pill-rare">Rare</span>
                  <h3 className={styles.name}>Hidden in {p.stateName}</h3>
                  <p className={styles.where}>Unlock by contributing</p>
                </div>
              </button>
            ) : (
              <Link href={p.href} className={styles.card}>
                <div className={styles.media}>
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image} alt="" loading="lazy" />
                  ) : (
                    <div className={styles.placeholder}>{p.name.slice(0, 1)}</div>
                  )}
                </div>
                <div className={styles.body}>
                  <span className={styles.chips}>
                    <span className={`pill pill-${p.category}`}>{LABEL[p.category]}</span>
                    <CategoryTag id={p.placeCategory} size="sm" className={styles.tagOnPhoto} />
                  </span>
                  <h3 className={styles.name}>{p.name}</h3>
                  <p className={styles.where}>
                    {p.kind === "city" ? p.stateName : `${p.cityName}, ${p.stateName}`}
                    {p.avgRating > 0 && <span className={styles.rating}>★ {p.avgRating.toFixed(1)}</span>}
                  </p>
                </div>
              </Link>
            )}
          </li>
        ))}
      </ul>
      <button type="button" className={`${styles.arrow} ${styles.right}`} onClick={() => scroll(1)} disabled={edges.end} aria-label="Next">
        →
      </button>
    </div>
  );
}
