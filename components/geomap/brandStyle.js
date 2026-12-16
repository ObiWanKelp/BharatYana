// components/geomap/brandStyle.js
//
// BharatYana's own MapLibre style: parchment land, soft terracotta roads,
// muted indigo water, quiet green parks and Inter labels.
//
// Written for the OpenMapTiles schema (what MapTiler serves). Deliberately
// left out: every provider POI (shops, transit, businesses, airports, peaks,
// house numbers), all provider boundaries, and country/state labels. Our own
// Government of India boundaries (DataMeet) are drawn on top instead; see
// overlay.js. Place markers are added at runtime by placesLayer.js.
import { TILE_PROVIDER } from "./tiles";

export const PALETTE = {
  land: "#F3ECE0",
  landOutside: "#E8E3DA",
  residential: "#EFE6D8",
  park: "#DCE5CC",
  wood: "#D2DDC2",
  sand: "#EEE1C6",
  ice: "#F4F2EE",
  water: "#AFB9D4",
  waterLine: "#A3AECB",
  waterText: "#56628A",
  building: "#E7DCCB",
  buildingLine: "#DCCFBB",
  motorway: "#E3A381",
  motorwayCase: "#CC8763",
  primary: "#ECC0A3",
  primaryCase: "#D9A584",
  secondary: "#F5DAC6",
  secondaryCase: "#E2C3AB",
  minor: "#FFFDF9",
  minorCase: "#E4D9C9",
  path: "#D3C2AC",
  rail: "#CBBFAE",
  ink: "#2A2520",
  inkSoft: "#4A4239",
  muted: "#776E62",
  halo: "#FFFDF9",
  parkText: "#5C7A55",
  stateLine: "#8E8274",
  nationLine: "#3B342D",
  accent: "#B4582F",
  popular: "#C98B3A",
  underrated: "#5F8B6B",
  rare: "#7A5C99",
};

// One font per layer: each font has its own glyph folder in /public/map-glyphs.
const F = {
  regular: ["Inter Regular"],
  medium: ["Inter Medium"],
  semibold: ["Inter SemiBold"],
  italic: ["Inter Italic"],
};

const NAME = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];
const zw = (stops) => ["interpolate", ["exponential", 1.45], ["zoom"], ...stops.flat()];
const cls = (...c) => ["match", ["get", "class"], c, true, false];

function roadPair(id, classes, minzoom, casing, fill, widths) {
  const filter = ["all", ["==", ["geometry-type"], "LineString"], cls(...classes), ["!=", ["get", "brunnel"], "tunnel"]];
  return [
    {
      id: `${id}-case`,
      type: "line",
      source: "base",
      "source-layer": "transportation",
      minzoom,
      filter,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": casing, "line-width": zw(widths.map(([z, w]) => [z, w + 1.6])), "line-opacity": 0.9 },
    },
    {
      id,
      type: "line",
      source: "base",
      "source-layer": "transportation",
      minzoom,
      filter,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": fill, "line-width": zw(widths) },
    },
  ];
}

function baseLayers(P) {
  return [
    { id: "land", type: "background", paint: { "background-color": P.land } },

    // ── Land cover & use ──
    {
      id: "landcover-wood",
      type: "fill",
      source: "base",
      "source-layer": "landcover",
      filter: cls("wood", "forest"),
      paint: { "fill-color": P.wood, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.35, 10, 0.7] },
    },
    {
      id: "landcover-grass",
      type: "fill",
      source: "base",
      "source-layer": "landcover",
      filter: cls("grass", "farmland", "wetland"),
      paint: { "fill-color": P.park, "fill-opacity": 0.35 },
    },
    {
      id: "landcover-sand",
      type: "fill",
      source: "base",
      "source-layer": "landcover",
      filter: cls("sand"),
      paint: { "fill-color": P.sand, "fill-opacity": 0.8 },
    },
    {
      id: "landcover-ice",
      type: "fill",
      source: "base",
      "source-layer": "landcover",
      filter: cls("ice"),
      paint: { "fill-color": P.ice },
    },
    {
      id: "landuse-residential",
      type: "fill",
      source: "base",
      "source-layer": "landuse",
      minzoom: 9,
      filter: cls("residential", "suburb", "neighbourhood", "commercial", "retail"),
      paint: { "fill-color": P.residential, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0, 12, 0.8] },
    },
    {
      id: "landuse-green",
      type: "fill",
      source: "base",
      "source-layer": "landuse",
      minzoom: 10,
      filter: cls("cemetery", "pitch", "stadium", "playground", "garden"),
      paint: { "fill-color": P.park, "fill-opacity": 0.7 },
    },
    {
      id: "park",
      type: "fill",
      source: "base",
      "source-layer": "park",
      paint: { "fill-color": P.park, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 11, 0.85] },
    },

    // ── Water ──
    {
      id: "waterway",
      type: "line",
      source: "base",
      "source-layer": "waterway",
      minzoom: 6,
      filter: ["!=", ["get", "brunnel"], "tunnel"],
      layout: { "line-cap": "round" },
      paint: {
        "line-color": P.waterLine,
        "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 6, ["match", ["get", "class"], "river", 0.8, 0.2], 14, ["match", ["get", "class"], "river", 4, 1.4], 18, ["match", ["get", "class"], "river", 12, 4]],
      },
    },
    {
      id: "water",
      type: "fill",
      source: "base",
      "source-layer": "water",
      filter: ["!=", ["get", "brunnel"], "tunnel"],
      paint: { "fill-color": P.water, "fill-antialias": true },
    },

    // ── Buildings (street level only, kept faint) ──
    {
      id: "building",
      type: "fill",
      source: "base",
      "source-layer": "building",
      minzoom: 14.5,
      paint: {
        "fill-color": P.building,
        "fill-outline-color": P.buildingLine,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14.5, 0, 16, 0.75],
      },
    },

    // ── Roads ──
    {
      id: "road-path",
      type: "line",
      source: "base",
      "source-layer": "transportation",
      minzoom: 14,
      filter: ["all", ["==", ["geometry-type"], "LineString"], cls("path", "track")],
      paint: { "line-color": P.path, "line-width": zw([[14, 0.6], [18, 1.8]]), "line-dasharray": [2, 1.5] },
    },
    {
      id: "rail",
      type: "line",
      source: "base",
      "source-layer": "transportation",
      minzoom: 9,
      filter: ["all", ["==", ["geometry-type"], "LineString"], cls("rail", "transit")],
      paint: { "line-color": P.rail, "line-width": zw([[9, 0.6], [16, 1.6]]), "line-dasharray": [3, 2] },
    },
    ...roadPair("road-minor", ["minor", "service"], 12.5, P.minorCase, P.minor, [[12.5, 0.6], [15, 3], [18, 14]]),
    ...roadPair("road-secondary", ["secondary", "tertiary"], 9, P.secondaryCase, P.secondary, [[9, 0.5], [12, 1.6], [15, 5], [18, 18]]),
    ...roadPair("road-primary", ["primary", "trunk"], 6, P.primaryCase, P.primary, [[6, 0.4], [10, 1.5], [14, 5], [18, 22]]),
    ...roadPair("road-motorway", ["motorway"], 5, P.motorwayCase, P.motorway, [[5, 0.5], [10, 1.8], [14, 6], [18, 24]]),

    // Our GoI boundary overlay slots in here (see overlay.js), under the labels.
  ];
}

function labelLayers(P) {
  return [
    ...["Point", "LineString"].map((geom) => ({
      id: geom === "Point" ? "label-water" : "label-water-line",
      type: "symbol",
      source: "base",
      "source-layer": "water_name",
      filter: ["==", ["geometry-type"], geom],
      layout: {
        "text-field": NAME,
        "text-font": F.italic,
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11, 10, 13],
        "text-letter-spacing": 0.08,
        "text-max-width": 8,
        "symbol-placement": geom === "Point" ? "point" : "line",
      },
      paint: { "text-color": P.waterText, "text-halo-color": "rgba(175,185,212,0.6)", "text-halo-width": 1 },
    })),
    {
      id: "label-waterway",
      type: "symbol",
      source: "base",
      "source-layer": "waterway",
      minzoom: 11,
      filter: cls("river", "canal"),
      layout: {
        "text-field": NAME,
        "text-font": F.italic,
        "text-size": 11.5,
        "symbol-placement": "line",
        "text-letter-spacing": 0.06,
      },
      paint: { "text-color": P.waterText, "text-halo-color": P.halo, "text-halo-width": 1.2 },
    },
    {
      id: "label-park",
      type: "symbol",
      source: "base",
      "source-layer": "park",
      minzoom: 9,
      filter: ["==", ["geometry-type"], "Point"],
      layout: {
        "text-field": NAME,
        "text-font": F.italic,
        "text-size": 11.5,
        "text-max-width": 8,
        "text-padding": 6,
      },
      paint: { "text-color": P.parkText, "text-halo-color": P.halo, "text-halo-width": 1.2 },
    },
    {
      id: "label-road",
      type: "symbol",
      source: "base",
      "source-layer": "transportation_name",
      minzoom: 13,
      filter: cls("motorway", "trunk", "primary", "secondary", "tertiary", "minor"),
      layout: {
        "text-field": NAME,
        "text-font": F.regular,
        "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 17, 12.5],
        "symbol-placement": "line",
        "text-rotation-alignment": "map",
        "symbol-spacing": 320,
      },
      paint: { "text-color": P.muted, "text-halo-color": P.halo, "text-halo-width": 1.4 },
    },
    // Localities: neighbourhoods, sectors, suburbs, villages.
    {
      id: "label-locality",
      type: "symbol",
      source: "base",
      "source-layer": "place",
      minzoom: 11,
      filter: cls("suburb", "neighbourhood", "quarter", "hamlet", "locality", "isolated_dwelling"),
      layout: {
        "text-field": NAME,
        "text-font": F.medium,
        "text-size": ["interpolate", ["linear"], ["zoom"], 11, 9.5, 16, 12],
        "text-transform": "uppercase",
        "text-letter-spacing": 0.1,
        "text-max-width": 7,
        "text-padding": 4,
      },
      paint: { "text-color": P.muted, "text-halo-color": P.halo, "text-halo-width": 1.4 },
    },
    {
      id: "label-village",
      type: "symbol",
      source: "base",
      "source-layer": "place",
      minzoom: 9,
      filter: cls("village"),
      layout: {
        "text-field": NAME,
        "text-font": F.regular,
        "text-size": ["interpolate", ["linear"], ["zoom"], 9, 10, 15, 13],
        "text-max-width": 8,
      },
      paint: { "text-color": P.inkSoft, "text-halo-color": P.halo, "text-halo-width": 1.4 },
    },
    {
      id: "label-town",
      type: "symbol",
      source: "base",
      "source-layer": "place",
      minzoom: 6,
      filter: cls("town"),
      layout: {
        "text-field": NAME,
        "text-font": F.medium,
        "text-size": ["interpolate", ["linear"], ["zoom"], 6, 10.5, 14, 14.5],
        "text-max-width": 8,
      },
      paint: { "text-color": P.inkSoft, "text-halo-color": P.halo, "text-halo-width": 1.5 },
    },
    {
      id: "label-city",
      type: "symbol",
      source: "base",
      "source-layer": "place",
      minzoom: 4,
      filter: cls("city"),
      layout: {
        "text-field": NAME,
        "text-font": F.semibold,
        "text-size": ["interpolate", ["linear"], ["zoom"], 4, 11, 8, 14, 14, 18],
        "text-max-width": 8,
        "text-letter-spacing": 0.01,
      },
      paint: { "text-color": P.ink, "text-halo-color": P.halo, "text-halo-width": 1.6 },
    },
  ];
}

/**
 * The full style object. `overlay` layers (GoI boundaries) are inserted
 * between the base map and the labels.
 */
export function buildBrandStyle({ origin, overlay = [], overlayLabels = [], overlaySources = {} }) {
  const P = PALETTE;
  return {
    version: 8,
    name: "BharatYana",
    // Inter glyphs are served from our own site, so the labels match the
    // brand and don't depend on the tile provider.
    glyphs: `${origin}/map-glyphs/{fontstack}/{range}.pbf`,
    sources: {
      base: { ...TILE_PROVIDER.source, attribution: TILE_PROVIDER.attribution },
      ...overlaySources,
    },
    layers: [...baseLayers(P), ...overlay, ...overlayLabels, ...labelLayers(P)],
  };
}
