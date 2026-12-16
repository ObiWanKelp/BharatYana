"use client";
// components/geomap/BrandMap.js
//
// The street-level map, in BharatYana's style, with India's official
// boundaries drawn over it. Import it with next/dynamic (ssr: false) so
// maplibre-gl (~250 KB gzipped) only loads when a map is actually shown.
import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildBrandStyle } from "./brandStyle";
import { overlayLayers, overlayLabelLayers, overlaySources, applyBoundaries } from "./overlay";
import { TILE_PROVIDER } from "./tiles";
import styles from "./BrandMap.module.css";

// Keep the camera around India (with room for the islands).
const INDIA_BOUNDS = [
  [55, -2],
  [110, 42],
];

/**
 * props:
 *  view         { center: [lng, lat], zoom } or { bounds: [[w,s],[e,n]], padding }
 *  cooperative  true on maps embedded in a scrolling page: one finger scrolls
 *               the page, two fingers move the map, ctrl/⌘ + wheel zooms.
 *  onReady(map, { boundaries, maplibregl })
 *  className, children (overlay UI, absolutely positioned)
 */
export default function BrandMap({ view, cooperative = false, onReady, className = "", children, label = "Map" }) {
  const box = useRef(null);
  const mapRef = useRef(null);
  const ready = useRef(onReady);
  ready.current = onReady;
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const style = buildBrandStyle({
      origin: window.location.origin,
      overlay: overlayLayers,
      overlayLabels: overlayLabelLayers,
      overlaySources,
    });
    if (!TILE_PROVIDER.hasKey) {
      // No key (local dev without .env): draw our own layers on parchment.
      style.sources = { ...overlaySources };
      style.layers = style.layers.filter((l) => !l.source || l.source !== "base");
    }

    const opts = {
      container: el,
      style,
      minZoom: 3.2,
      maxZoom: 18.5,
      maxBounds: INDIA_BOUNDS,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      cooperativeGestures: cooperative,
      fadeDuration: 180,
      ...(view?.bounds
        ? { bounds: view.bounds, fitBoundsOptions: { padding: view.padding ?? 40 } }
        : { center: view?.center || [79, 22.5], zoom: view?.zoom ?? 4 }),
    };
    const map = new maplibregl.Map(opts);
    mapRef.current = map;
    el._map = map; // handy for debugging and browser tests
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        // © MapTiler / © OpenStreetMap come from the tile source itself.
        customAttribution:
          'Boundaries: Government of India, via <a href="https://datameet.org" target="_blank" rel="noopener">DataMeet</a>',
      }),
      "bottom-right",
    );
    map.on("error", (e) => {
      // Tile or glyph hiccups shouldn't break the page; log for debugging.
      if (process.env.NODE_ENV !== "production" || window.__mapDebug) console.warn("[map]", e?.error?.message || e);
    });

    let live = true;
    map.once("load", async () => {
      const boundaries = await applyBoundaries(map).catch(() => null);
      if (!live) return;
      setLoaded(true);
      ready.current?.(map, { boundaries, maplibregl });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(el);
    return () => {
      live = false;
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; callers move it through the map instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`${styles.wrap} ${loaded ? styles.loaded : ""} ${className}`}>
      <div ref={box} className={styles.map} role="region" aria-label={label} />
      {TILE_PROVIDER.hasKey && (
        <a className={styles.logo} href={TILE_PROVIDER.logo.href} target="_blank" rel="noopener">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={TILE_PROVIDER.logo.src} alt={TILE_PROVIDER.logo.alt} width={67} height={20} />
        </a>
      )}
      {children}
    </div>
  );
}
