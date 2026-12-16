// components/geomap/overlay.js
//
// India's boundaries as officially depicted by the Government of India
// (DataMeet, CC BY 2.5 IN), drawn over the vector tiles. The provider's own
// boundary layers are never added to the style (see brandStyle.js), so these
// are the only borders anyone sees. Land outside India is softly washed out.
import { feature, merge } from "topojson-client";
import polylabel from "polylabel";
import { loadTopo, stateFromTopo } from "@/components/map/geo";
import { STATE_CITIES } from "@/lib/places/cities";
import { PALETTE } from "./brandStyle";
import { TILE_PROVIDER } from "./tiles";

const EMPTY = { type: "FeatureCollection", features: [] };
export const BOUNDARY_URL = "/maps/india-boundaries.json";
export const DETAIL_URL = "/maps/india-boundaries-detail.json";

export const overlaySources = {
  "goi-mask": { type: "geojson", data: EMPTY },
  "goi-states": { type: "geojson", data: EMPTY },
  "goi-outline": { type: "geojson", data: EMPTY },
  // District lines and names of the state in view.
  "goi-districts": { type: "geojson", data: EMPTY },
  "goi-district-labels": { type: "geojson", data: EMPTY },
  // Major cities from lib/places/cities.js. Only drawn when there are no
  // vector tiles (which carry OpenStreetMap's own city names).
  "ref-cities": { type: "geojson", data: EMPTY },
};

// Labels that sit with the base map's labels (inserted after them).
export const overlayLabelLayers = [
  {
    id: "goi-district-labels",
    type: "symbol",
    source: "goi-district-labels",
    minzoom: 5.2,
    maxzoom: 10.5,
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Inter Medium"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 5.2, 9.5, 9, 12],
      "text-transform": "uppercase",
      "text-letter-spacing": 0.12,
      "text-max-width": 8,
      "text-padding": 6,
    },
    paint: {
      "text-color": PALETTE.muted,
      "text-opacity": ["interpolate", ["linear"], ["zoom"], 5.2, 0, 5.8, 0.75, 10, 0.75, 10.5, 0],
      "text-halo-color": PALETTE.halo,
      "text-halo-width": 1.4,
    },
  },
  ...(TILE_PROVIDER.hasKey
    ? []
    : [
        {
          id: "ref-cities-dot",
          type: "circle",
          source: "ref-cities",
          minzoom: 4.5,
          paint: {
            "circle-radius": ["case", ["get", "capital"], 3.6, 2.6],
            "circle-color": PALETTE.inkSoft,
            "circle-stroke-color": PALETTE.halo,
            "circle-stroke-width": 1.2,
          },
        },
        {
          id: "ref-cities",
          type: "symbol",
          source: "ref-cities",
          minzoom: 4.5,
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["Inter SemiBold"],
            "text-size": ["case", ["get", "capital"], 13.5, 12],
            "text-anchor": "left",
            "text-offset": [0.6, 0],
            "text-optional": true,
          },
          paint: { "text-color": PALETTE.ink, "text-halo-color": PALETTE.halo, "text-halo-width": 1.6 },
        },
      ]),
];

const REF_CITIES = {
  type: "FeatureCollection",
  features: Object.values(STATE_CITIES)
    .flat()
    .map((c) => ({
      type: "Feature",
      properties: { name: c.name, capital: Boolean(c.capital) },
      geometry: { type: "Point", coordinates: [c.lng, c.lat] },
    })),
};

/** One label point per district: the most interior point of its largest part. */
function districtLabelPoints(districts) {
  const features = [];
  for (const f of districts.features) {
    const g = f.geometry;
    if (!g || !f.properties?.name) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    let best = null;
    for (const poly of polys) {
      const p = polylabel(poly, 0.005);
      if (!best || p.distance > best.distance) best = p;
    }
    if (best) {
      features.push({
        type: "Feature",
        properties: { name: f.properties.name },
        geometry: { type: "Point", coordinates: [best[0], best[1]] },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

/** Draw one state's district lines and names (pass the topojson-derived FC). */
export function setDistricts(map, districts) {
  map.getSource("goi-districts")?.setData(districts || EMPTY);
  map.getSource("goi-district-labels")?.setData(districts ? districtLabelPoints(districts) : EMPTY);
}

/** Load and draw the districts of a state by map slug. */
export async function showStateDistricts(map, slug) {
  if (!slug) return setDistricts(map, null);
  const geo = stateFromTopo(await loadTopo(`/maps/states/${slug}.json`));
  setDistricts(map, geo.districts);
}

export const overlayLayers = [
  {
    id: "goi-mask",
    type: "fill",
    source: "goi-mask",
    paint: { "fill-color": PALETTE.landOutside, "fill-opacity": 0.82 },
  },
  {
    id: "goi-districts",
    type: "line",
    source: "goi-districts",
    minzoom: 6,
    // District lines come from the 2011 census map, which is only accurate
    // at district scale, so they fade out before street level.
    maxzoom: 10.5,
    paint: {
      "line-color": PALETTE.stateLine,
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.25, 9.5, 0.2, 10.5, 0],
      "line-width": 0.8,
      "line-dasharray": [2, 2],
    },
  },
  {
    id: "goi-states",
    type: "line",
    source: "goi-states",
    layout: { "line-join": "round" },
    paint: {
      "line-color": PALETTE.stateLine,
      "line-opacity": 0.55,
      "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.7, 10, 1.4, 16, 2],
      "line-dasharray": [4, 2],
    },
  },
  {
    id: "goi-outline-halo",
    type: "line",
    source: "goi-outline",
    layout: { "line-join": "round" },
    paint: { "line-color": PALETTE.accent, "line-opacity": 0.12, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 4, 12, 10] },
  },
  {
    id: "goi-outline",
    type: "line",
    source: "goi-outline",
    layout: { "line-join": "round" },
    paint: { "line-color": PALETTE.nationLine, "line-opacity": 0.7, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1, 12, 2] },
  },
];


const signedArea = (ring) => {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  return a;
};
/** Ring wound counter-clockwise (ccw = true) or clockwise. */
const wind = (ring, ccw) => ((signedArea(ring) > 0) === ccw ? ring : ring.slice().reverse());

/** A world-sized polygon with `geometry` (Polygon or MultiPolygon) cut out. */
export function maskOutside(geometry) {
  // MapLibre treats a ring as a hole only when it winds the opposite way to
  // the outer ring.
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const holes = polys.map((p) => wind(p[0], false));
  const world = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [wind(world, true), ...holes] } };
}

const cache = new Map();

/**
 * States, merged national outline and outside mask, as GeoJSON. Cached.
 * `detail: true` loads the street-level file (~800 KB gzipped, every island).
 */
export function loadBoundaries({ detail = false } = {}) {
  const url = detail ? DETAIL_URL : BOUNDARY_URL;
  if (!cache.has(url)) {
    cache.set(
      url,
      loadTopo(url).then((topo) => {
        const obj = topo.objects.states;
        const states = feature(topo, obj);
        const outline = merge(topo, obj.geometries);
        return {
          detail,
          states,
          outline: { type: "Feature", properties: {}, geometry: outline },
          mask: maskOutside(outline),
        };
      }),
    );
  }
  return cache.get(url);
}

// Past this zoom the light boundaries are too coarse (and drop the smallest
// islands), so the detailed file takes over.
export const DETAIL_ZOOM = 6.5;

function draw(map, b) {
  if (!map.getSource("goi-states")) return;
  map._goi = b;
  map.getSource("goi-states").setData(b.states);
  map.getSource("goi-outline").setData(b.outline);
  map.getSource("goi-mask").setData(b.mask);
  drawFocus(map);
}

/** The explored state: outline + wash over everything else. */
function drawFocus(map) {
  const slug = map._goiFocus;
  const b = map._goi;
  if (!slug || !b || !map.getSource("focus-state")) return;
  const f = b.states.features.find((x) => x.properties.slug === slug);
  if (!f) return;
  map.getSource("focus-state").setData(f);
  map.getSource("focus-mask").setData(maskOutside(f.geometry));
}

/** Highlight one state (its sources and layers must already exist). */
export function setFocusState(map, slug) {
  map._goiFocus = slug;
  drawFocus(map);
}

/** Boundaries currently drawn on this map (light or detailed). */
export const currentBoundaries = (map) => map._goi || null;

/**
 * Fill the overlay sources once the style has loaded, then switch to the
 * detailed boundaries the first time the map is zoomed past DETAIL_ZOOM.
 */
export async function applyBoundaries(map) {
  const b = await loadBoundaries();
  draw(map, b);
  map.getSource("ref-cities")?.setData(REF_CITIES);
  const upgrade = () => {
    if (map.getZoom() < DETAIL_ZOOM - 0.25) return;
    map.off("zoom", upgrade);
    loadBoundaries({ detail: true })
      .then((d) => map.getStyle() && draw(map, d))
      .catch(() => {});
  };
  map.on("zoom", upgrade);
  upgrade();
  return b;
}

/** [[w,s],[e,n]] of one state, by map slug. */
export function stateBounds(boundaries, slug) {
  const f = boundaries.states.features.find((x) => x.properties.slug === slug);
  if (!f) return null;
  let w = 180, s = 90, e = -180, n = -90;
  const walk = (c) => {
    if (typeof c[0] === "number") {
      w = Math.min(w, c[0]); e = Math.max(e, c[0]);
      s = Math.min(s, c[1]); n = Math.max(n, c[1]);
    } else c.forEach(walk);
  };
  walk(f.geometry.coordinates);
  return [[w, s], [e, n]];
}
