"use client";
// /recommend location picker: a street-level map of the chosen state with a
// search box and a draggable pin. Tap the map to move the pin; the exact
// point is what gets saved.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { geoContains } from "d3-geo";
import BrandMap from "./BrandMap";
import { stateBounds, loadBoundaries, setFocusState, showStateDistricts } from "./overlay";
import { geocode, TILE_PROVIDER } from "./tiles";
import { PALETTE } from "./brandStyle";
import styles from "./LocationPicker.module.css";

const EMPTY = { type: "FeatureCollection", features: [] };

function pinElement() {
  const el = document.createElement("div");
  el.className = styles.pin;
  el.innerHTML =
    '<svg width="34" height="44" viewBox="-17 -40 34 44" aria-hidden="true">' +
    '<path d="M0,0 C-8,-10 -13,-16 -13,-23 A13,13 0 1 1 13,-23 C13,-16 8,-10 0,0 Z" />' +
    '<circle cy="-23" r="4.6" fill="#fff" /></svg>';
  el.setAttribute("aria-label", "Drag to move the pin");
  return el;
}

/**
 * props:
 *  mapSlug, stateName     the state picked in step 1
 *  pin, onPin({lat,lng})  controlled pin
 *  areas                  existing areas nearby, drawn as reference dots
 *  states                 homepage state data (to offer a switch)
 *  onSwitchState(slug)    the pin is in another state and they want to move there
 */
export default function LocationPicker({ mapSlug, stateName, pin, onPin, areas = [], states = {}, onSwitchState }) {
  const mapRef = useRef(null);
  const glRef = useRef(null);
  const markerRef = useRef(null);
  const onPinRef = useRef(onPin);
  onPinRef.current = onPin;
  const [boundaries, setBoundaries] = useState(null);
  // Which-state checks near a border need the detailed boundaries.
  const [detail, setDetail] = useState(null);
  useEffect(() => {
    let live = true;
    loadBoundaries({ detail: true })
      .then((d) => live && setDetail(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const onReady = useCallback(
    (map, { boundaries: b, maplibregl }) => {
      mapRef.current = map;
      glRef.current = maplibregl;
      setBoundaries(b);
      const bounds = b && stateBounds(b, mapSlug);
      if (bounds) map.fitBounds(bounds, { padding: 24, duration: 0 });

      // Same treatment as the state explorer: the chosen state is in focus,
      // everything outside it is washed out, and its districts are named.
      map.addSource("focus-mask", { type: "geojson", data: EMPTY });
      map.addLayer({
        id: "focus-mask",
        type: "fill",
        source: "focus-mask",
        paint: { "fill-color": PALETTE.landOutside, "fill-opacity": 0.78 },
      });
      map.addSource("focus-state", { type: "geojson", data: EMPTY });
      map.addLayer({
        id: "focus-state-halo",
        type: "line",
        source: "focus-state",
        layout: { "line-join": "round" },
        paint: { "line-color": PALETTE.accent, "line-opacity": 0.14, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 3, 12, 12] },
      });
      map.addLayer({
        id: "focus-state",
        type: "line",
        source: "focus-state",
        layout: { "line-join": "round" },
        paint: { "line-color": PALETTE.accent, "line-opacity": 0.8, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 1, 9, 2, 12, 3] },
      });
      setFocusState(map, mapSlug);
      showStateDistricts(map, mapSlug).catch(() => {});

      map.addSource("areas", { type: "geojson", data: EMPTY });
      map.addLayer({
        id: "areas",
        type: "circle",
        source: "areas",
        paint: { "circle-radius": 4, "circle-color": PALETTE.muted, "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 },
      });
      map.addLayer({
        id: "areas-label",
        type: "symbol",
        source: "areas",
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["Inter Medium"],
          "text-size": 12,
          "text-anchor": "left",
          "text-offset": [0.7, 0],
          "text-optional": true,
        },
        paint: { "text-color": PALETTE.inkSoft, "text-halo-color": "#FFFDF9", "text-halo-width": 1.5 },
      });

      map.on("click", (e) => onPinRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Reference dots for existing areas.
  useEffect(() => {
    mapRef.current?.getSource("areas")?.setData({
      type: "FeatureCollection",
      features: areas
        .filter((a) => a.location)
        .map((a) => ({
          type: "Feature",
          properties: { name: a.name },
          geometry: { type: "Point", coordinates: [a.location.lng, a.location.lat] },
        })),
    });
  }, [areas, boundaries]);

  // The pin itself: a draggable marker that follows `pin`.
  useEffect(() => {
    const map = mapRef.current;
    const gl = glRef.current;
    if (!map || !gl) return;
    if (!pin) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      markerRef.current = new gl.Marker({ element: pinElement(), draggable: true, anchor: "bottom" })
        .setLngLat([pin.lng, pin.lat])
        .addTo(map);
      markerRef.current.on("dragend", () => {
        const ll = markerRef.current.getLngLat();
        onPinRef.current({ lat: ll.lat, lng: ll.lng });
      });
    } else {
      markerRef.current.setLngLat([pin.lng, pin.lat]);
    }
    if (!map.getBounds().contains([pin.lng, pin.lat])) map.easeTo({ center: [pin.lng, pin.lat], duration: 400 });
  }, [pin, boundaries]);

  // Which state the pin is actually in.
  const pinState = useMemo(() => {
    const b = detail || boundaries;
    if (!pin || !b) return null;
    const f = b.states.features.find((s) => geoContains(s, [pin.lng, pin.lat]));
    return f ? { slug: f.properties.slug, name: f.properties.name } : { slug: null };
  }, [pin, boundaries, detail]);

  const flyTo = (r) => {
    const map = mapRef.current;
    if (!map) return;
    if (r.bbox && r.bbox[2] - r.bbox[0] > 0.01) {
      map.fitBounds([[r.bbox[0], r.bbox[1]], [r.bbox[2], r.bbox[3]]], { padding: 30, maxZoom: 16, duration: 700 });
    } else {
      map.flyTo({ center: [r.lng, r.lat], zoom: 16, duration: 700 });
    }
    onPin({ lat: r.lat, lng: r.lng });
  };

  const [locating, setLocating] = useState(false);
  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        const r = { lat: p.coords.latitude, lng: p.coords.longitude };
        mapRef.current?.flyTo({ center: [r.lng, r.lat], zoom: 16, duration: 700 });
        onPin(r);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className={styles.wrap}>
      <SearchBox onPick={flyTo} near={() => mapRef.current?.getCenter()} stateName={stateName} />
      <div className={styles.map}>
        <BrandMap view={{ center: [79, 22.5], zoom: 4 }} cooperative onReady={onReady} label={`Map of ${stateName}. Tap to drop a pin.`}>
          <button type="button" className={styles.locate} onClick={useMyLocation} disabled={locating}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            </svg>
            {locating ? "Finding you…" : "I'm here now"}
          </button>
        </BrandMap>
      </div>
      <div className={styles.status} aria-live="polite">
        {pin ? (
          <>
            <span className={styles.coords}>
              Pinned at {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
            </span>
            <span className={styles.hint}>Drag the pin or tap the map to fine-tune it.</span>
          </>
        ) : (
          <span className={styles.hint}>Search for it, or zoom in and tap the exact spot.</span>
        )}
      </div>
      {pinState && pinState.slug !== mapSlug && (
        <p className={styles.outside}>
          {pinState.slug
            ? `That spot is in ${pinState.name}, not ${stateName}.`
            : "That spot is outside India's boundaries."}
          {pinState.slug && states[pinState.slug] && onSwitchState && (
            <button type="button" className={styles.switch} onClick={() => onSwitchState(pinState.slug)}>
              Switch to {pinState.name}
            </button>
          )}
        </p>
      )}
      {!TILE_PROVIDER.hasKey && <p className={styles.hint}>Street map and search need NEXT_PUBLIC_MAPTILER_KEY.</p>}
    </div>
  );
}

function SearchBox({ onPick, near, stateName }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hi, setHi] = useState(0);

  useEffect(() => {
    if (q.trim().length < 3) {
      setResults([]);
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setBusy(true);
      const c = near();
      const r = await geocode(q, { proximity: c && { lat: c.lat, lng: c.lng }, signal: ctl.signal });
      if (!ctl.signal.aborted) {
        setResults(r);
        setHi(0);
        setBusy(false);
      }
    }, 280);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const pick = (r) => {
    setQ(r.name);
    setOpen(false);
    onPick(r);
  };

  return (
    <div className={styles.search}>
      <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <input
        className={styles.searchInput}
        type="search"
        value={q}
        placeholder={`Search a place, street or area in ${stateName}`}
        aria-label="Search for a place"
        aria-expanded={open && results.length > 0}
        aria-controls="lp-results"
        role="combobox"
        autoComplete="off"
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!results.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHi((h) => Math.min(h + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHi((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(results[hi]);
          }
        }}
      />
      {busy && <span className={styles.spinner} aria-hidden />}
      {open && results.length > 0 && (
        <ul id="lp-results" className={styles.results} role="listbox">
          {results.map((r, i) => (
            <li key={r.id} role="option" aria-selected={i === hi}>
              <button
                type="button"
                className={i === hi ? styles.resultOn : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(r)}
              >
                <strong>{r.name}</strong>
                {r.context && <span>{r.context}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
