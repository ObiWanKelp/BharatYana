// components/geomap/placesLayer.js
//
// Our places on a MapLibre map: clustered markers coloured by category,
// spread-out ("spiderfied") markers for places that share a spot, and the
// soft, blurred areas of rare places the viewer hasn't unlocked.
//
// Items come straight from /api/map/points or /api/map/:state, which have
// already been through lib/places/visibility.js on the server: a locked rare
// item only carries `approx` (a stored, randomly offset point), never its
// real location, so there is nothing exact here to leak.
import { matchesFilters } from "@/lib/places/placeCategories";
import { PALETTE as P } from "./brandStyle";

const EMPTY = { type: "FeatureCollection", features: [] };
import { CLUSTER_MAX_ZOOM } from "./constants";
export { CLUSTER_MAX_ZOOM };
// Shares of the radius. Stacked faint fills fade towards the edge, so the
// area reads as a blur rather than a hard circle.
const RARE_RINGS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3];

const LAYERS = [
  "rare-area",
  "rare-area-mark",
  "places-cluster",
  "places-cluster-count",
  "spider-legs",
  "places-point",
  "places-point-label",
  "places-active",
  "spider-points",
];

const catColour = ["match", ["get", "category"], "popular", P.popular, "underrated", P.underrated, "rare", P.rare, P.accent];

function circlePolygon(lng, lat, km, steps = 48) {
  const ring = [];
  const dLat = km / 111.32;
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return ring;
}

function addLayers(map) {
  map.addSource("places", {
    type: "geojson",
    data: EMPTY,
    cluster: true,
    clusterRadius: 46,
    clusterMaxZoom: CLUSTER_MAX_ZOOM,
    clusterProperties: {
      popular: ["+", ["case", ["==", ["get", "category"], "popular"], 1, 0]],
      underrated: ["+", ["case", ["==", ["get", "category"], "underrated"], 1, 0]],
      rare: ["+", ["case", ["==", ["get", "category"], "rare"], 1, 0]],
    },
  });
  map.addSource("rare-areas", { type: "geojson", data: EMPTY });
  map.addSource("rare-marks", { type: "geojson", data: EMPTY });
  map.addSource("places-spider", { type: "geojson", data: EMPTY });

  map.addLayer({
    id: "rare-area",
    type: "fill",
    source: "rare-areas",
    paint: { "fill-color": P.rare, "fill-opacity": 0.035, "fill-antialias": false },
  });
  map.addLayer({
    id: "rare-area-mark",
    type: "symbol",
    source: "rare-marks",
    layout: {
      "text-field": "?",
      "text-font": ["Inter SemiBold"],
      "text-size": 15,
      "text-allow-overlap": true,
    },
    paint: { "text-color": P.rare, "text-halo-color": "#FFFDF9", "text-halo-width": 2 },
  });

  // Clusters: a cream disc with a ring in the colour of the biggest category.
  const majority = [
    "case",
    ["all", [">=", ["get", "rare"], ["get", "popular"]], [">=", ["get", "rare"], ["get", "underrated"]]], P.rare,
    [">=", ["get", "underrated"], ["get", "popular"]], P.underrated,
    P.popular,
  ];
  map.addLayer({
    id: "places-cluster",
    type: "circle",
    source: "places",
    filter: ["has", "point_count"],
    paint: {
      "circle-color": "#FFFDF9",
      "circle-radius": ["step", ["get", "point_count"], 15, 5, 18, 15, 22, 50, 27],
      "circle-stroke-color": majority,
      "circle-stroke-width": 3,
      "circle-opacity": 0.96,
    },
  });
  map.addLayer({
    id: "places-cluster-count",
    type: "symbol",
    source: "places",
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": ["Inter SemiBold"],
      "text-size": 13,
      "text-allow-overlap": true,
    },
    paint: { "text-color": P.ink },
  });

  map.addLayer({
    id: "spider-legs",
    type: "line",
    source: "places-spider",
    filter: ["==", ["geometry-type"], "LineString"],
    paint: { "line-color": P.ink, "line-opacity": 0.35, "line-width": 1.2 },
  });

  const point = {
    "circle-color": catColour,
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, ["match", ["get", "kind"], "city", 6, 5], 14, ["match", ["get", "kind"], "city", 9, 8]],
    "circle-stroke-color": "#FFFDF9",
    "circle-stroke-width": 2.2,
  };
  map.addLayer({
    id: "places-point",
    type: "circle",
    source: "places",
    filter: ["!", ["has", "point_count"]],
    paint: point,
  });
  map.addLayer({
    id: "places-point-label",
    type: "symbol",
    source: "places",
    minzoom: 11,
    filter: ["!", ["has", "point_count"]],
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Inter Medium"],
      "text-size": 12.5,
      "text-anchor": "left",
      "text-offset": [0.95, 0],
      "text-optional": true,
      "text-max-width": 10,
    },
    paint: { "text-color": P.ink, "text-halo-color": "#FFFDF9", "text-halo-width": 1.6 },
  });
  map.addLayer({
    id: "places-active",
    type: "circle",
    source: "places",
    filter: ["==", ["get", "id"], ""],
    paint: {
      "circle-color": "rgba(0,0,0,0)",
      "circle-radius": 15,
      "circle-stroke-color": P.ink,
      "circle-stroke-width": 2,
    },
  });
  map.addLayer({
    id: "spider-points",
    type: "circle",
    source: "places-spider",
    filter: ["==", ["geometry-type"], "Point"],
    paint: point,
  });
}

/**
 * Attach place layers to a loaded map.
 *
 * handlers: onMarker(item), onCluster({ items, center, canSplit, expansionZoom }),
 *           onArea(item), onBackground()
 * Returns { setItems(items, filter, type), setActive(id), clearSpider(), detach() }.
 */
export function attachPlaces(map, handlers = {}, { rareRadiusKm = 20 } = {}) {
  addLayers(map);
  let index = new Map();

  const itemsFor = (features) => features.map((f) => index.get(f.properties.id)).filter(Boolean);

  function clearSpider() {
    map.getSource("places-spider")?.setData(EMPTY);
  }

  // Lay the given items out on a circle (or spiral when there are many)
  // around `center`, in screen space, so each can be tapped.
  function spiderfy(center, items) {
    const c = map.project(center);
    const n = items.length;
    const features = [];
    items.forEach((it, i) => {
      let dx, dy;
      if (n <= 9) {
        const r = 30 + n * 2.5;
        const a = (i / n) * 2 * Math.PI - Math.PI / 2;
        dx = r * Math.cos(a);
        dy = r * Math.sin(a);
      } else {
        const a = 0.9 * i + 1;
        const r = 16 + 5.2 * a;
        dx = r * Math.cos(a);
        dy = r * Math.sin(a);
      }
      const ll = map.unproject([c.x + dx, c.y + dy]);
      features.push({
        type: "Feature",
        properties: { id: it.id, category: it.category, kind: it.kind, name: it.name },
        geometry: { type: "Point", coordinates: [ll.lng, ll.lat] },
      });
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: [[center.lng, center.lat], [ll.lng, ll.lat]] },
      });
    });
    map.getSource("places-spider").setData({ type: "FeatureCollection", features });
  }

  const samePlace = (items) =>
    items.length > 1 &&
    items.every(
      (it) => Math.abs(it.location.lat - items[0].location.lat) < 2e-5 && Math.abs(it.location.lng - items[0].location.lng) < 2e-5,
    );

  async function onClusterClick(e) {
    const f = e.features[0];
    const src = map.getSource("places");
    const id = f.properties.cluster_id;
    const [leaves, expansionZoom] = await Promise.all([
      src.getClusterLeaves(id, Infinity, 0),
      src.getClusterExpansionZoom(id),
    ]);
    const items = itemsFor(leaves);
    const center = { lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] };
    const canSplit = expansionZoom <= CLUSTER_MAX_ZOOM && !samePlace(items);
    if (canSplit) clearSpider();
    else spiderfy(center, items);
    handlers.onCluster?.({ items, center, canSplit, expansionZoom });
  }

  function onPointClick(e) {
    // Several places can sit on (nearly) the same spot past the cluster zoom.
    const near = map.queryRenderedFeatures(
      [
        [e.point.x - 6, e.point.y - 6],
        [e.point.x + 6, e.point.y + 6],
      ],
      { layers: ["places-point"] },
    );
    const items = itemsFor(near);
    if (items.length > 1) {
      // Spread them out so each can be tapped on its own.
      const [lng, lat] = near[0].geometry.coordinates;
      spiderfy({ lng, lat }, items);
      handlers.onBackground?.();
      return;
    }
    const item = index.get(e.features[0].properties.id);
    if (item) handlers.onMarker?.(item);
  }

  function onSpiderClick(e) {
    const item = index.get(e.features[0].properties.id);
    if (item) handlers.onMarker?.(item);
  }

  function onAreaClick(e) {
    const item = index.get(e.features[0].properties.id);
    if (item) handlers.onArea?.(item);
  }

  function onMapClick(e) {
    const hit = map.queryRenderedFeatures(e.point, {
      layers: ["places-cluster", "places-point", "spider-points", "rare-area"],
    });
    if (hit.length === 0) {
      clearSpider();
      handlers.onBackground?.();
    }
  }

  const pointer = () => (map.getCanvas().style.cursor = "pointer");
  const unpointer = () => (map.getCanvas().style.cursor = "");
  const clickable = ["places-cluster", "places-point", "spider-points", "rare-area"];

  map.on("click", "places-cluster", onClusterClick);
  map.on("click", "places-point", onPointClick);
  map.on("click", "spider-points", onSpiderClick);
  map.on("click", "rare-area", onAreaClick);
  map.on("click", onMapClick);
  map.on("zoomstart", clearSpider);
  for (const l of clickable) {
    map.on("mouseenter", l, pointer);
    map.on("mouseleave", l, unpointer);
  }

  function setItems(items, filter = "all", type = "all") {
    index = new Map();
    const points = [];
    const areas = [];
    const marks = [];
    for (const it of items || []) {
      if (!matchesFilters(it, filter, type)) continue;
      index.set(it.id, it);
      if (it.locked) {
        if (!it.approx) continue;
        const { lng, lat } = it.approx;
        for (const share of RARE_RINGS) {
          areas.push({
            type: "Feature",
            properties: { id: it.id },
            geometry: { type: "Polygon", coordinates: [circlePolygon(lng, lat, rareRadiusKm * share)] },
          });
        }
        marks.push({ type: "Feature", properties: { id: it.id }, geometry: { type: "Point", coordinates: [lng, lat] } });
      } else if (it.location) {
        points.push({
          type: "Feature",
          properties: { id: it.id, category: it.category, kind: it.kind, name: it.name },
          geometry: { type: "Point", coordinates: [it.location.lng, it.location.lat] },
        });
      }
    }
    clearSpider();
    map.getSource("places")?.setData({ type: "FeatureCollection", features: points });
    map.getSource("rare-areas")?.setData({ type: "FeatureCollection", features: areas });
    map.getSource("rare-marks")?.setData({ type: "FeatureCollection", features: marks });
  }

  function setActive(id) {
    if (!map.getLayer("places-active")) return;
    map.setFilter("places-active", ["all", ["!", ["has", "point_count"]], ["==", ["get", "id"], id || ""]]);
  }

  function detach() {
    map.off("click", "places-cluster", onClusterClick);
    map.off("click", "places-point", onPointClick);
    map.off("click", "spider-points", onSpiderClick);
    map.off("click", "rare-area", onAreaClick);
    map.off("click", onMapClick);
    map.off("zoomstart", clearSpider);
    for (const l of clickable) {
      map.off("mouseenter", l, pointer);
      map.off("mouseleave", l, unpointer);
    }
    for (const l of LAYERS) if (map.getLayer(l)) map.removeLayer(l);
  }

  return { setItems, setActive, clearSpider, detach, layers: LAYERS };
}
