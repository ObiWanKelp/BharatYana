"use client";
import styles from "./StateCarousel.module.css";

// A row of state chips that filters the list below.
// places: [{ _id, name, slug, subplaces }]
export default function StateCarousel({ places, onStateSelect, activeState }) {
  if (!places || places.length === 0) return null;
  const withPlaces = places
    .filter((p) => (p.subplaces || []).length > 0)
    .sort((a, b) => b.subplaces.length - a.subplaces.length || a.name.localeCompare(b.name));
  if (withPlaces.length === 0) return null;

  return (
    <div className={styles.row} role="group" aria-label="Filter by state">
      <span className={styles.label}>Most shared</span>
      <div className={styles.track}>
        {withPlaces.map((place) => {
          const on = activeState === place.name;
          return (
            <button
              key={place._id}
              type="button"
              className={`${styles.chip} ${on ? styles.on : ""}`}
              onClick={() => onStateSelect(on ? "" : place.name)}
              aria-pressed={on}
            >
              {place.name}
              <span className={styles.count}>{place.subplaces.length}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
