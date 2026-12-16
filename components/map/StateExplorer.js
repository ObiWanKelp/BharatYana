"use client";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { loadTopo, stateFromTopo } from "./geo";
import CategoryFilter from "./CategoryFilter";
import TypeFilter, { countCategories } from "@/components/categories/TypeFilter";
import CategoryTag from "@/components/categories/CategoryTag";
import { matchesFilters, placeCategory } from "@/lib/places/placeCategories";
import { CLUSTER_MAX_ZOOM } from "@/components/geomap/constants";
import styles from "./StateExplorer.module.css";

// Street-level MapLibre map, loaded only when a state is opened.
const StateMap = dynamic(() => import("@/components/geomap/StateMap"), {
  ssr: false,
  loading: () => null,
});

/**
 * Large centred overlay for one state: a street-level map with districts,
 * clustered places and rare areas, plus a side list. The India map stays
 * behind it, blurred and dimmed.
 */
export default function StateExplorer({ mapSlug, stateName, filter, onFilter, type = "all", onType, onClose, viewer, focus, pulse }) {
  const router = useRouter();
  const [geo, setGeo] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(null); // item id
  const [bounds, setBounds] = useState(null);
  const mapRef = useRef(null);
  const closeRef = useRef(null);

  // Load boundary + data in parallel.
  useEffect(() => {
    let live = true;
    setGeo(null);
    setData(null);
    setError(null);
    setActive(null);
    loadTopo(`/maps/states/${mapSlug}.json`)
      .then((t) => live && setGeo(stateFromTopo(t)))
      .catch(() => live && setError("Couldn't load the map for this state."));
    // The map opens framed on the state's GoI boundary (all its islands too).
    import("@/components/geomap/overlay")
      .then(({ loadBoundaries, stateBounds }) => loadBoundaries().then((b) => stateBounds(b, mapSlug)))
      .then((b) => live && setBounds(b))
      .catch(() => live && setError("Couldn't load the map for this state."));
    fetch(`/api/map/${mapSlug}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => live && setData(d))
      .catch(() => live && setError("Couldn't load places for this state."));
    return () => {
      live = false;
    };
  }, [mapSlug]);

  // Escape closes the card first, then the explorer. Lock page scroll.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (active) setActive(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Coming back from a place page: reopen that place's preview card.
  useEffect(() => {
    if (focus && data?.items?.some((i) => i.id === focus)) setActive(focus);
  }, [focus, data]);

  const items = useMemo(() => {
    const all = data?.items || [];
    return all.filter((i) => matchesFilters(i, filter, type));
  }, [data, filter, type]);
  // Category counts in this state, for the popularity filter in use.
  const typeCounts = useMemo(
    () => countCategories((data?.items || []).filter((i) => matchesFilters(i, filter, "all"))),
    [data, filter],
  );
  const typeLabel = placeCategory(type)?.label;

  // Picking a place in the list flies the map to it.
  const pick = useCallback((it) => {
    setActive(it.id);
    const map = mapRef.current;
    const ll = it.locked ? it.approx : it.location;
    // Past the cluster zoom, so the place shows as its own marker.
    // On phones the card docks along the bottom, so keep the place above it.
    const narrow = window.matchMedia("(max-width: 640px)").matches;
    if (map && ll) {
      map.flyTo({
        center: [ll.lng, ll.lat],
        zoom: it.locked ? 9 : Math.max(map.getZoom(), CLUSTER_MAX_ZOOM + 1),
        padding: narrow ? { top: 0, bottom: 150, left: 0, right: 0 } : undefined,
        duration: 700,
      });
    }
  }, []);

  const open = useCallback(
    (item) => {
      if (item && !item.locked && item.href) router.push(item.href);
    },
    [router],
  );

  const s = data?.stats;
  const title = data?.name || stateName;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={`Explore ${title}`}>
      <div className={styles.backdrop} onClick={onClose} />
      <div className={styles.panel}>
        {/* ── Map side ── */}
        <div className={styles.mapSide}>
          {!(geo && data && bounds) && !error && <div className={styles.loading}>Loading {stateName}…</div>}
          {error && <div className={styles.loading}>{error}</div>}
          {geo && data && bounds && (
            <StateMap
              mapSlug={mapSlug}
              bounds={bounds}
              geo={geo}
              items={data.items}
              filter={filter}
              type={type}
              viewer={viewer}
              rareRadiusKm={data.rareRadiusKm}
              active={active}
              onActive={setActive}
              mapRef={mapRef}
            />
          )}

          <div className={styles.legend}>
            <span className={styles.lgPopular}>Popular</span>
            <span className={styles.lgUnderrated}>Underrated</span>
            <span className={styles.lgRare}>Rare</span>
          </div>
        </div>

        {/* ── Sidebar ── */}
        <aside className={styles.side}>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ×
          </button>
          <p className={styles.eyebrow}>State explorer</p>
          <h2 className={styles.title}>{title}</h2>
          {data?.description && <p className={styles.desc}>{data.description}</p>}

          {s && (
            <div className={styles.stats}>
              <div><strong>{s.total}</strong><span>places</span></div>
              <div><strong>{s.cities}</strong><span>cities</span></div>
              <div><strong>{s.avgRating > 0 ? s.avgRating.toFixed(1) : "–"}</strong><span>avg rating</span></div>
            </div>
          )}

          <CategoryFilter value={filter} onChange={onFilter} size="sm" pulse={pulse} />
          {onType && (
            <div className={styles.typeFilter}>
              <TypeFilter value={type} onChange={onType} counts={typeCounts} size="sm" />
            </div>
          )}

          <ul className={styles.list}>
            {data && items.length === 0 && (
              <li className={styles.empty}>
                {filter === "all" && type === "all"
                  ? "No places here yet. Know a spot worth visiting?"
                  : `No ${[filter !== "all" && filter, typeLabel && typeLabel.toLowerCase()].filter(Boolean).join(" ")} places here yet.`}
              </li>
            )}
            {items.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  className={`${styles.row} ${active === it.id ? styles.rowActive : ""}`}
                  onClick={() => pick(it)}
                  onDoubleClick={() => open(it)}
                >
                  <span className={`${styles.rowDot} ${styles[`d_${it.category}`]}`} />
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>{it.locked ? "Hidden rare place" : it.name}</span>
                    {!it.locked && it.placeCategory && <CategoryTag id={it.placeCategory} size="sm" className={styles.rowTag} />}
                    <span className={styles.rowMeta}>
                      {it.locked
                        ? `Unlock with ${viewer?.required ?? 3} approved contributions`
                        : [it.kind === "city" ? (it.placeType === "spot" ? "Spot" : "Area") : it.cityName, it.avgRating > 0 ? `★ ${it.avgRating.toFixed(1)}` : null, !it.location ? "not on map yet" : null]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {data?.slug && (
            <Link href={`/places/${data.slug}`} className={`btn btn-secondary ${styles.allLink}`}>
              See all of {title} & recommend a place
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
