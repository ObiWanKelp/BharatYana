"use client";
import CategoryPicker from "@/components/categories/CategoryPicker";
import styles from "./DiscoveryFields.module.css";

const OPTIONS = [
  { id: "popular", label: "Popular", hint: "Well known, worth it anyway" },
  { id: "underrated", label: "Underrated", hint: "Deserves more visitors" },
  { id: "rare", label: "Rare", hint: "Fragile or secret; shown only to contributors" },
];

/** Parse "lat, lng" into numbers, or null. */
export function parseCoords(text) {
  const m = String(text || "").match(/(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}

const TYPES = [
  { id: "area", label: "An area", hint: "City, town, village, region, valley or island. Others can add places inside it." },
  { id: "spot", label: "A single spot", hint: "Beach, cafe, temple, viewpoint, fort or shop. Others can share tips about it." },
];

/** Category, popularity and optional location, shared by the recommendation forms. */
export default function DiscoveryFields({ category, onCategory, coords, onCoords, disabled, placeType, onPlaceType, placeCategory, onPlaceCategory }) {
  return (
    <>
      {onPlaceType && (
        <div className="form-group">
          <label>Is it an area or a single spot?</label>
          <div className={styles.types} role="radiogroup">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={placeType === t.id}
                className={`${styles.opt} ${placeType === t.id ? styles.typeOn : ""}`}
                onClick={() => onPlaceType(t.id)}
                disabled={disabled}
              >
                <strong>{t.label}</strong>
                <span>{t.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {onPlaceCategory && (
        <div className="form-group">
          <label htmlFor="disc-place-category">What is it?</label>
          <CategoryPicker id="disc-place-category" value={placeCategory} onChange={onPlaceCategory} disabled={disabled} required />
        </div>
      )}
      <div className="form-group">
        <label>How well known is it?</label>
        <div className={styles.options} role="radiogroup">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={category === o.id}
              className={`${styles.opt} ${styles[o.id]} ${category === o.id ? styles.on : ""}`}
              onClick={() => onCategory(o.id)}
              disabled={disabled}
            >
              <strong>{o.label}</strong>
              <span>{o.hint}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="form-group">
        <label htmlFor="disc-coords">Location (optional)</label>
        <input
          id="disc-coords"
          value={coords}
          onChange={(e) => onCoords(e.target.value)}
          placeholder="lat, lng — right-click the spot in Google Maps to copy it"
          inputMode="decimal"
          disabled={disabled}
        />
        {category === "rare" && (
          <small className={styles.note}>
            Exact locations of rare places are never shown publicly. Others only see a rough area until they unlock it.
          </small>
        )}
      </div>
    </>
  );
}
