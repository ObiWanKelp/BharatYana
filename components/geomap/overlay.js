// components/geomap/overlay.js
//
// India's boundaries as officially depicted by the Government of India
// (DataMeet, CC BY 2.5 IN), drawn over the vector tiles. The provider's own
// boundary layers are never added to the style (see brandStyle.js), so these
// are the only borders anyone sees. Land outside India is softly washed out.
import { feature, merge } from "topojson-client";
import { loadTopo } from "@/components/map/geo";
import { PALETTE } from "./brandStyle";

const EMPTY = { type: "FeatureCollection", features: [] };
export const BOUNDARY_URL = "/maps/india-boundaries.json";

export const overlaySources = {
  "goi-mask": { type: "geojson", data: EMPTY },
  "goi-states": { type: "geojson", data: EMPTY },
  "goi-outline": { type: "geojson", data: EMPTY },
  // District lines of the state being explored (optional).
  "goi-districts": { type: "geojson", data: EMPTY },
};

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
    paint: {
      "line-color": PALETTE.stateLine,
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.25, 12, 0.15],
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

let cached = null;

const signedArea = (ring) => {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  return a;
};
/** Ring wound counter-clockwise (ccw = true) or clockwise. */
const wind = (ring, ccw) => ((signedArea(ring) > 0) === ccw ? ring : ring.slice().reverse());

/** States, merged national outline and outside mask, as GeoJSON. Cached. */
export function loadBoundaries() {
  if (!cached) {
    cached = loadTopo(BOUNDARY_URL).then((topo) => {
      const obj = topo.objects.states;
      const states = feature(topo, obj);
      const outline = merge(topo, obj.geometries);
      // A world rectangle with India cut out of it. MapLibre treats a ring as
      // a hole only when it winds the opposite way to the outer ring.
      const polys = outline.type === "Polygon" ? [outline.coordinates] : outline.coordinates;
      const holes = polys.map((p) => wind(p[0], false));
      const mask = {
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [
            wind(
              [
                [-180, -85],
                [180, -85],
                [180, 85],
                [-180, 85],
                [-180, -85],
              ],
              true,
            ),
            ...holes,
          ],
        },
      };
      return {
        states,
        outline: { type: "Feature", properties: {}, geometry: outline },
        mask,
      };
    });
  }
  return cached;
}

/** Fill the overlay sources once the style has loaded. */
export async function applyBoundaries(map) {
  const b = await loadBoundaries();
  if (!map.getSource("goi-states")) return b;
  map.getSource("goi-states").setData(b.states);
  map.getSource("goi-outline").setData(b.outline);
  map.getSource("goi-mask").setData(b.mask);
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
