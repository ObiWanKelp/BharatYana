"use client";
import styles from "./CategoryFilter.module.css";

export const FILTERS = [
  { id: "all", label: "All" },
  { id: "popular", label: "Popular" },
  { id: "underrated", label: "Underrated" },
  { id: "rare", label: "Rare" },
];

export default function CategoryFilter({ value, onChange, size = "md", pulse }) {
  return (
    <div className={`${styles.group} ${size === "sm" ? styles.sm : ""}`} role="radiogroup" aria-label="Filter places">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          role="radio"
          aria-checked={value === f.id}
          className={`${styles.btn} ${value === f.id ? styles.on : ""} ${styles[f.id]} ${pulse === f.id ? styles.pulse : ""}`}
          onClick={() => onChange(f.id)}
        >
          {f.id !== "all" && <span className={styles.dot} />}
          {f.label}
        </button>
      ))}
    </div>
  );
}
