"use client";
// Homepage street-level map. It opens at exactly the view the d3 India map
// was showing, then flies in to the state or point the visitor asked for, so
// the two read as one continuous zoom. Zooming back out past country level
// (or the back button) hands over to the d3 map again.
import { useCallback, useEffect, useRef, useState } from "react";
import { geoContains } from "d3-geo";
import PlacesMap from "./PlacesMap";
import { stateBounds, showStateDistricts, currentBoundaries } from "./overlay";
import styles from "./DeepMap.module.css";

let pointsPromise = null;
function loadPoints() {
  if (!pointsPromise) {
    pointsPromise = fetch("/api/map/points", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("points"))))
      .catch((e) => {
        pointsPromise = null;
        throw e;
      });
  }
  return pointsPromise;
}

/**
 * props:
 *  start     { center, zoom } matching the d3 map
 *  target    { slug } or { lngLat }
 *  states    homepage per-state data (names, which states have a page)
 *  filter, viewer
 *  onShown()           the map is drawn at the d3 view: start the crossfade
 *  onExit()            back to the d3 map
 *  onExplore(slug)     open the state explorer
 */
export default function DeepMap({ start, target, states, filter, viewer, onShown, onExit, onExplore }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [here, setHere] = useState(target?.slug || null);
  const mapRef = useRef(null);
  const leaving = useRef(false);

  useEffect(() => {
    let live = true;
    loadPoints()
      .then((d) => live && setData(d))
      .catch(() => live && setError(true));
    return () => {
      live = false;
    };
  }, []);

  const exit = useCallback(() => {
    const map = mapRef.current;
    if (leaving.current) return;
    leaving.current = true;
    if (!map) return onExit();
    map.flyTo({ center: start.center, zoom: start.zoom, duration: 550, essential: true });
    map.once("moveend", () => onExit());
  }, [start, onExit]);

  const onReady = useCallback(
    (map, { boundaries }) => {
      mapRef.current = map;
      // Once the first tiles are drawn at the d3 view, crossfade and fly in.
      let went = false;
      const go = () => {
        if (went) return;
        went = true;
        onShown?.();
        const bounds = target?.slug && boundaries ? stateBounds(boundaries, target.slug) : null;
        if (bounds) {
          map.fitBounds(bounds, { padding: 36, duration: 1000, essential: true });
        } else if (target?.lngLat) {
          map.flyTo({ center: target.lngLat, zoom: Math.max(start.zoom + 2.5, 6.5), duration: 1000, essential: true });
        }
      };
      map.once("idle", go);
      setTimeout(go, 1200);

      // Which state is in the middle of the view (for the "Explore" chip).
      const whereAmI = () => {
        const b = currentBoundaries(map) || boundaries;
        if (!b) return;
        const c = map.getCenter();
        const f = b.states.features.find((s) => geoContains(s, [c.lng, c.lat]));
        const slug = f ? f.properties.slug : null;
        setHere(slug);
        // District lines and names for the state in the middle of the view.
        if (slug !== shownState) {
          shownState = slug;
          showStateDistricts(map, slug).catch(() => {});
        }
      };
      let shownState;
      if (target?.slug) {
        shownState = target.slug;
        showStateDistricts(map, target.slug).catch(() => {});
      }
      map.on("moveend", whereAmI);

      // Zooming out past country level goes back to the d3 map.
      map.on("zoomend", (e) => {
        if (!e.originalEvent || leaving.current) return;
        if (map.getZoom() < start.zoom - 0.1) {
          leaving.current = true;
          onExit();
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const zoomBy = (d) => mapRef.current?.easeTo({ zoom: mapRef.current.getZoom() + d, duration: 300 });
  const hereState = here && states?.[here];

  return (
    <div className={styles.wrap}>
      <PlacesMap
        view={{ center: start.center, zoom: start.zoom }}
        cooperative
        label="Street-level map of places in India"
        items={data?.items || []}
        rareRadiusKm={data?.rareRadiusKm}
        filter={filter}
        viewer={viewer}
        onReady={onReady}
      >
        <div className={styles.topBar}>
          <button type="button" className={styles.back} onClick={exit}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M15 18l-6-6 6-6" />
            </svg>
            All of India
          </button>
          {hereState && (
            <button type="button" className={styles.explore} onClick={() => onExplore(here)}>
              Explore {hereState.name}
              <span aria-hidden>→</span>
            </button>
          )}
        </div>

        <div className={styles.zoomCtl}>
          <button type="button" onClick={() => zoomBy(1)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => zoomBy(-1)} aria-label="Zoom out">−</button>
        </div>

        {error && <p className={styles.note}>Couldn&apos;t load places. The map still works; try again in a moment.</p>}
      </PlacesMap>
    </div>
  );
}
