"use client";
// "All categories ▾" filter. Lists only the categories that have places
// (with counts), plus whichever one is currently chosen.
import { useMemo } from "react";
import { groupedCategories, placeCategory, PLACE_CATEGORIES } from "@/lib/places/placeCategories";
import styles from "./categories.module.css";

/**
 * props:
 *  value      "all" or a category id
 *  onChange(v)
 *  counts     { [categoryId]: number } for the places in view; omit to list all
 *  size       "md" | "sm"
 */
export default function TypeFilter({ value = "all", onChange, counts, size = "md", id }) {
  const list = useMemo(
    () => (counts ? PLACE_CATEGORIES.filter((c) => counts[c.id] > 0 || c.id === value) : PLACE_CATEGORIES),
    [counts, value],
  );
  const current = placeCategory(value);
  const active = value !== "all" && current;
  return (
    <div className={`${styles.filter} ${size === "sm" ? styles.filterSm : ""} ${active ? styles.filterOn : ""}`}>
      <span className={styles.filterIcon} aria-hidden>{active ? current.icon : "🏷️"}</span>
      <select
        id={id}
        aria-label="Filter by category"
        value={active ? value : "all"}
        onChange={(e) => onChange(e.target.value)}
        className={styles.filterSelect}
      >
        <option value="all">All categories</option>
        {groupedCategories(list).map((g) => (
          <optgroup key={g.id} label={g.label}>
            {g.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
                {counts ? ` (${counts[c.id] || 0})` : ""}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {active && (
        <button type="button" className={styles.filterClear} onClick={() => onChange("all")} aria-label="Clear category filter">
          ×
        </button>
      )}
    </div>
  );
}

/** Count items per category id (locked rare places have none). */
export function countCategories(items) {
  const out = {};
  for (const it of items || []) if (it.placeCategory) out[it.placeCategory] = (out[it.placeCategory] || 0) + 1;
  return out;
}
