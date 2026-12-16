"use client";
// The places inside a tapped cluster, as cards. A bottom sheet on phones and
// a side list on wider screens (both inside the map).
import CategoryTag from "@/components/categories/CategoryTag";
import { useEffect, useRef } from "react";
import styles from "./ClusterSheet.module.css";

const LABEL = { popular: "Popular", underrated: "Underrated", rare: "Rare" };

export default function ClusterSheet({ items, canSplit, onZoom, onPick, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => e.key === "Escape" && (e.stopPropagation(), onClose());
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const sorted = items
    .slice()
    .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0) || a.name.localeCompare(b.name));

  return (
    <section ref={ref} tabIndex={-1} className={styles.sheet} aria-label={`${items.length} places here`}>
      <span className={styles.grip} aria-hidden />
      <header className={styles.head}>
        <h3>
          {items.length} places here
        </h3>
        <div className={styles.actions}>
          {canSplit && onZoom && (
            <button type="button" className={styles.zoom} onClick={onZoom}>
              Zoom in
            </button>
          )}
          <button type="button" className={styles.x} onClick={onClose} aria-label="Close list">
            ×
          </button>
        </div>
      </header>
      <ul className={styles.list}>
        {sorted.map((it) => (
          <li key={it.id}>
            <button type="button" className={styles.card} onClick={() => onPick(it)}>
              <span className={styles.thumb}>
                {it.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.image} alt="" loading="lazy" />
                ) : (
                  <span aria-hidden>{it.name.slice(0, 1)}</span>
                )}
              </span>
              <span className={styles.text}>
                <span className={styles.name}>{it.name}</span>
                <span className={styles.meta}>
                  <span className={`pill pill-${it.category}`}>{LABEL[it.category]}</span>
                  <CategoryTag id={it.placeCategory} size="sm" />
                  <span>{it.avgRating > 0 ? `★ ${it.avgRating.toFixed(1)}` : "Not rated yet"}</span>
                </span>
                {it.cityName && <span className={styles.where}>{it.cityName}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
