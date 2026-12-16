"use client";
// Picker for what a place is (cafe, beach, fort…). The list comes from
// lib/places/placeCategories.js.
import { groupedCategories, placeCategory } from "@/lib/places/placeCategories";
import styles from "./categories.module.css";

/**
 * props: value (id or ""), onChange(id or ""), id, disabled, allowNone
 * allowNone adds a "No category" choice that sends "none" (admin edits).
 */
export default function CategoryPicker({ value, onChange, id = "place-category", disabled, allowNone = false, required = false }) {
  const current = placeCategory(value);
  return (
    <div className={`${styles.picker} ${current ? styles.pickerHasIcon : ""}`}>
      {current && <span className={styles.pickerIcon} aria-hidden>{current.icon}</span>}
      <select
        id={id}
        value={current ? current.id : value === "none" ? "none" : ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        required={required}
        className={styles.select}
      >
        <option value="" disabled={!allowNone}>Pick a category…</option>
        {allowNone && <option value="none">No category</option>}
        {groupedCategories().map((g) => (
          <optgroup key={g.id} label={g.label}>
            {g.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
