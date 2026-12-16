"use client";
import { useState, useMemo } from "react";
import StateCarousel from "./StateCarousel";
import styles from "./PlaceSearch.module.css";
import PlaceCard from "./PlaceCard";
import cardStyles from "./PlaceCard.module.css";
import Icon from "@/components/Icon";
import TypeFilter from "@/components/categories/TypeFilter";
import { placeCategory } from "@/lib/places/placeCategories";

// places shape: [{ _id, name, slug, image, description,
//   subplaces: [{ _id, name, description, placeCategory }] }]
// (subplaces holds every visible city, spot and place in the state)
export default function PlaceSearch({ places }) {
  const [query, setQuery] = useState("");
  const [activeState, setActiveState] = useState("");
  const [type, setType] = useState("all");

  const q = query.trim().toLowerCase();

  const typeCounts = useMemo(() => {
    const c = {};
    for (const p of places) for (const s of p.subplaces || []) if (s.placeCategory) c[s.placeCategory] = (c[s.placeCategory] || 0) + 1;
    return c;
  }, [places]);

  const results = useMemo(() => {
    if (!q && !activeState && type === "all")
      return places.map((p) => ({ ...p, matchedSubs: [] }));

    return places.reduce((acc, place) => {
      const nameMatch = type === "all" && place.name.toLowerCase().includes(q);

      // state-carousel filter: exact name match (carousel now uses real place names)
      const stateMatch = !activeState || place.name === activeState;

      // search subplaces for query matches
      // A category filter narrows to places of that category; the query also
      // matches category names ("cafe", "fort").
      const matchedSubs =
        q || type !== "all"
          ? (place.subplaces || []).filter((s) => {
              if (type !== "all" && s.placeCategory !== type) return false;
              if (!q) return true;
              const cat = placeCategory(s.placeCategory)?.label.toLowerCase() || "";
              return (
                s.name.toLowerCase().includes(q) ||
                (s.description || "").toLowerCase().includes(q) ||
                (cat && cat.includes(q))
              );
            })
          : [];

      const queryHit = type !== "all" ? matchedSubs.length > 0 : !q || nameMatch || matchedSubs.length > 0;

      if (queryHit && stateMatch) {
        acc.push({ ...place, matchedSubs });
      }
      return acc;
    }, []);
  }, [q, activeState, places, type]);

  const isFiltering = !!q || !!activeState || type !== "all";

  return (
    <>
      {/* ── Search bar ── */}
      <div className={styles.searchSection}>
        <div className={styles.head}>
          <h2 className={styles.title}>Browse by state</h2>
          <p className={styles.sub}>
            {places.length} states and union territories. Search a town, a dish, a fort or a kind of place.
          </p>
        </div>
        <div className={styles.searchWrap}>
          <span className={styles.icon} aria-hidden>
            <Icon name="search" size={18} />
          </span>
          <input
            type="search"
            className={styles.input}
            placeholder="Search places, states, cities, experiences…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search places"
          />
          {query && (
            <button
              className={styles.clear}
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <Icon name="close" size={14} />
            </button>
          )}
        </div>
        {Object.keys(typeCounts).length > 0 && (
          <div className={styles.typeRow}>
            <TypeFilter value={type} onChange={setType} counts={typeCounts} />
          </div>
        )}

        <StateCarousel places={places} onStateSelect={setActiveState} activeState={activeState} />

        {/* active filter chips + count */}
        {isFiltering && (
          <div className={styles.resultsBar}>
            <span>
              {results.length} result{results.length !== 1 ? "s" : ""}
            </span>
            <div className={styles.activeFilters}>
              {activeState && (
                <span className={styles.chip}>
                  {activeState}
                  <button
                    className={styles.chipRemove}
                    onClick={() => setActiveState("")}
                    aria-label={`Remove ${activeState} filter`}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </span>
              )}
              {q && (
                <span className={styles.chip}>
                  "{query}"
                  <button
                    className={styles.chipRemove}
                    onClick={() => setQuery("")}
                    aria-label="Remove search filter"
                  >
                    <Icon name="close" size={14} />
                  </button>
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Results grid ── */}
      <section className={styles.results}>
        <div className="container">
          {results.length === 0 ? (
            <div className="empty-state">
              <p>No places match your search. Try a different keyword.</p>
            </div>
          ) : (
            <div className={cardStyles.grid}>
              {results.map((place) => (
                <ResultCard
                  key={place._id}
                  place={place}
                  matchedSubs={place.matchedSubs}
                  query={q}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

// State tile that also shows matched place names when searching
function ResultCard({ place, matchedSubs, query }) {
  return (
    <PlaceCard
      place={place}
      name={<Highlight text={place.name} query={query} />}
      count={(place.subplaces || []).length}
    >
      {matchedSubs.length > 0 && (
        <div className={cardStyles.matches}>
          {matchedSubs.map((s) => (
            <span key={s._id} className={styles.matchTag}>
              {placeCategory(s.placeCategory) ? (
                <span aria-hidden>{placeCategory(s.placeCategory).icon}</span>
              ) : (
                <Icon name="pin" size={14} />
              )}{" "}
              <Highlight text={s.name} query={query} />
            </span>
          ))}
        </div>
      )}
    </PlaceCard>
  );
}

// Bold-highlight matching substring
function Highlight({ text, query }) {
  if (!query) return text;
  const idx = text.toLowerCase().indexOf(query);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark
        style={{ background: "#FFF3CD", borderRadius: 2, padding: "0 1px" }}
      >
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}
