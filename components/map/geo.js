"use client";
// Shared map helpers: topology loading (cached), projection fitting and
// four-colouring so neighbouring states never share a colour.
import { feature, neighbors, merge } from "topojson-client";
import { geoMercator, geoPath, geoDistance } from "d3-geo";
import polylabel from "polylabel";

const cache = new Map();

export function loadTopo(url) {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`Failed to load ${url}`);
        return r.json();
      }),
    );
  }
  return cache.get(url);
}

export function statesFromTopo(topo) {
  const obj = topo.objects.states;
  const fc = feature(topo, obj);
  const nb = neighbors(obj.geometries);
  // Greedy colouring, most-connected first, with 4 colours.
  const order = fc.features.map((_, i) => i).sort((a, b) => nb[b].length - nb[a].length);
  const colour = new Array(fc.features.length).fill(-1);
  for (const i of order) {
    const used = new Set(nb[i].map((j) => colour[j]));
    let c = 0;
    // Start at a rotating offset so colours spread evenly instead of piling on 0.
    for (let k = 0; k < 4; k++) {
      const cand = (i + k) % 4;
      if (!used.has(cand)) {
        c = cand;
        break;
      }
    }
    colour[i] = c;
  }
  fc.features.forEach((f, i) => (f.properties.colour = colour[i]));
  return fc;
}

/** Districts feature collection + merged outline for one state file. */
export function stateFromTopo(topo) {
  const key = Object.keys(topo.objects)[0];
  const obj = topo.objects[key];
  return {
    districts: feature(topo, obj),
    outline: merge(topo, obj.geometries),
  };
}

export function fitProjection(geo, width, height, padding = 16) {
  return geoMercator().fitExtent(
    [
      [padding, padding],
      [width - padding, height - padding],
    ],
    geo,
  );
}

export { geoPath };

/** Pixel radius of a `km` circle around [lng, lat] under `projection`. */
export function kmToPixels(projection, lngLat, km) {
  const [x, y] = projection(lngLat);
  const deg = km / 111.32;
  const [x2, y2] = projection([lngLat[0], lngLat[1] + deg]);
  return Math.hypot(x2 - x, y2 - y) || 0;
}

export { geoDistance };

/** Best interior point of a feature's largest polygon, in projected coordinates. */
export function labelPoint(feature, projection) {
  const g = feature.geometry;
  if (!g) return null;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  let best = null;
  for (const poly of polys) {
    const rings = poly.map((ring) => ring.map((c) => projection(c)));
    const p = polylabel(rings, 0.5);
    if (!best || p.distance > best.distance) best = p;
  }
  return best ? { x: best[0], y: best[1], r: best.distance } : null;
}

/** District name labels; `fits(k)` says whether the name fits at zoom k. */
export function districtLabels(features, projection) {
  return features
    .map((f) => {
      const pt = labelPoint(f, projection);
      const name = f.properties?.name;
      if (!pt || !name) return null;
      return { name, ...pt };
    })
    .filter(Boolean);
}
export const DISTRICT_FONT = 9;
export function districtFits(label, k) {
  // Uppercase with letter-spacing ≈ 0.68em per glyph; compare in map units.
  const half = (label.name.length * DISTRICT_FONT * 0.68) / 2 / k;
  return half <= label.r * 1.15 && (DISTRICT_FONT * 0.7) / k <= label.r;
}
