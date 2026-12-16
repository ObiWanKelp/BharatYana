"use client";
import { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import StateCarousel from "./StateCarousel";
import styles from "./PlaceSearch.module.css";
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
      {/* ── Carousel ── */}
      <StateCarousel
        places={places}
        onStateSelect={setActiveState}
        activeState={activeState}
      />

      {/* ── Search bar ── */}
      <div className={styles.searchSection}>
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
      <section style={{ padding: "2rem 0 4rem" }} id="places">
        <div className="container">
          {!isFiltering && (
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                marginBottom: "2rem",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <h2 style={{ position: "relative" }}>
                Browse by State
                <span
                  style={{
                    display: "block",
                    width: 48,
                    height: 3,
                    background: "var(--terracotta)",
                    borderRadius: 2,
                    marginTop: "0.4rem",
                  }}
                />
              </h2>
              {places.length > 0 && (
                <span
                  style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}
                >
                  {places.length} place{places.length !== 1 ? "s" : ""}
                </span>
              )}
            </div>
          )}

          {results.length === 0 ? (
            <div className="empty-state">
              <p>No places match your search. Try a different keyword.</p>
            </div>
          ) : (
            <div className="grid-cards">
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

// Extended PlaceCard that also shows matched sub-place names when searching
function ResultCard({ place, matchedSubs, query }) {
  return (
    <Link href={`/places/${place.slug}`} className={cardStyles.card}>
      <div className={cardStyles.imageWrap}>
        {place.image ? (
          <Image
            src={place.image}
            alt={place.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={styles.image}
          />
        ) : (
          <div className={cardStyles.placeholder}><Icon name="compass" size={30} strokeWidth={1.2} /></div>
        )}
      </div>

      <div className={cardStyles.body}>
        <h3 className={cardStyles.name}>
          <Highlight text={place.name} query={query} />
        </h3>
        {place.description && (
          <p className={cardStyles.desc}>{place.description}</p>
        )}

        {/* show matched sub-place names */}
        {matchedSubs.length > 0 && (
          <div
            style={{
              marginTop: "0.5rem",
              display: "flex",
              flexWrap: "wrap",
              gap: "0.3rem",
            }}
          >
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

        <span className={cardStyles.cta}>Explore</span>
      </div>
    </Link>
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
