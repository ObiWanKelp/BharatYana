"use client";
// The state explorer's map: one state at street level, its districts, every
// place in it, and pinned tips once you zoom in.
import { matchesFilters } from "@/lib/places/placeCategories";
import { useCallback, useEffect, useMemo, useRef } from "react";
import PlacesMap from "./PlacesMap";
import { PALETTE } from "./brandStyle";
import { setDistricts, setFocusState } from "./overlay";

const EMPTY = { type: "FeatureCollection", features: [] };

function tipsGeoJSON(items) {
  const features = [];
  for (const it of items || []) {
    if (it.locked) continue;
    for (const p of it.tipPins || []) {
      features.push({
        type: "Feature",
        properties: { itemId: it.id, text: p.text, place: it.name },
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

/**
 * props: mapSlug, bounds ([[w,s],[e,n]] from the GoI boundaries), geo ({ districts, outline } from the state's topojson), items,
 * filter, type, viewer, rareRadiusKm, active, onActive(id), mapRef (filled with the
 * MapLibre map so the side list can fly to a place).
 */
export default function StateMap({ mapSlug, bounds, geo, items, filter, type = "all", viewer, rareRadiusKm, active, onActive, mapRef }) {
  const view = useMemo(() => ({ bounds, padding: 28 }), [bounds]);
  const local = useRef(null);
  const onActiveRef = useRef(onActive);
  onActiveRef.current = onActive;

  const visibleItems = useMemo(
    () => (items || []).filter((i) => matchesFilters(i, filter, type)),
    [items, filter, type],
  );

  const onReady = useCallback(
    (map) => {
      local.current = map;
      if (mapRef) mapRef.current = map;
      setDistricts(map, geo.districts);

      // Only the explored state is in focus: everything outside it gets a
      // parchment wash (labels and places outside included), and the state
      // gets a terracotta outline. Cheaper and crisper than a real blur.
      map.addSource("focus-mask", { type: "geojson", data: EMPTY });
      map.addLayer(
        {
          id: "focus-mask",
          type: "fill",
          source: "focus-mask",
          paint: { "fill-color": PALETTE.landOutside, "fill-opacity": 0.78 },
        },
        "rare-area",
      );
      map.addSource("focus-state", { type: "geojson", data: EMPTY });
      map.addLayer(
        {
          id: "focus-state-halo",
          type: "line",
          source: "focus-state",
          layout: { "line-join": "round" },
          paint: { "line-color": PALETTE.accent, "line-opacity": 0.14, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 3, 12, 12] },
        },
        "rare-area",
      );
      map.addLayer(
        {
          id: "focus-state",
          type: "line",
          source: "focus-state",
          layout: { "line-join": "round" },
          paint: { "line-color": PALETTE.accent, "line-opacity": 0.8, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 1, 9, 2, 12, 3] },
        },
        "rare-area",
      );

      // Drawn from the same GoI boundaries as the national outline, and
      // redrawn in full detail once the map loads the detailed file.
      setFocusState(map, mapSlug);

      // Pinned tips: small diamonds, only once you're zoomed in.
      map.addSource("tips", { type: "geojson", data: EMPTY });
      map.addLayer(
        {
          id: "tips",
          type: "symbol",
          source: "tips",
          minzoom: 13,
          layout: {
            "text-field": "◆",
            "text-font": ["Inter Regular"],
            "text-size": 13,
            "text-allow-overlap": true,
          },
          paint: { "text-color": PALETTE.accent, "text-halo-color": "#FFFDF9", "text-halo-width": 2 },
        },
        "places-cluster",
      );
      map.on("click", "tips", (e) => onActiveRef.current?.(e.features[0].properties.itemId));
      map.on("mouseenter", "tips", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "tips", () => (map.getCanvas().style.cursor = ""));
      map.getSource("tips").setData(tipsGeoJSON(visibleItems));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [geo],
  );

  useEffect(() => {
    local.current?.getSource("tips")?.setData(tipsGeoJSON(visibleItems));
  }, [visibleItems]);

  return (
    <PlacesMap
      view={view}
      label="Street-level map of this state"
      items={items}
      filter={filter}
      type={type}
      rareRadiusKm={rareRadiusKm}
      viewer={viewer}
      active={active}
      onActive={onActive}
      onReady={onReady}
      showLegend={false}
    />
  );
}
