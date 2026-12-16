// lib/places/mapData.js
//
// Read models for the interactive map. Everything returned here has already
// been through lib/places/visibility.js, so it is safe to send to the browser.
import { loadPlaces, invalidateMapCache } from "./cache";

export { invalidateMapCache };
import { serializeItem, RARE_APPROX_RADIUS_KM } from "./visibility";
import { STATE_CITIES, lookupCity } from "./cities";

// Map slugs come from the boundary files (public/maps). Database slugs were
// typed by hand, so match on a normalised name and a few known aliases.
const ALIASES = {
  orissa: "odisha",
  pondicherry: "puducherry",
  nctofdelhi: "delhi",
  newdelhi: "delhi",
  jammukashmir: "jammuandkashmir",
  andamannicobar: "andamanandnicobarislands",
  andamanandnicobar: "andamanandnicobarislands",
  andamannicobarislands: "andamanandnicobarislands",
  dadraandnagarhavelianddamananddiu: "dadraandnagarhavelianddamananddiu",
  dadranagarhavelidamandiu: "dadraandnagarhavelianddamananddiu",
  uttaranchal: "uttarakhand",
};
const key = (s) => {
  const k = String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z]/g, "");
  return ALIASES[k] || k;
};

/** Map slug for a Place document (e.g. "tamil-nadu"). */
export function mapSlugFor(place) {
  const k = key(place.name);
  for (const slug of Object.keys(STATE_CITIES)) {
    if (key(slug) === k) return slug;
  }
  const s = key(place.slug);
  for (const slug of Object.keys(STATE_CITIES)) {
    if (key(slug) === s) return slug;
  }
  return null;
}

/** All approved cities and attractions of one Place, serialized for `viewer`. */
function itemsOf(place, viewer, mapSlug) {
  const out = [];
  for (const sub of place.subplaces || []) {
    if (sub.status !== "approved") continue;
    const city = serializeItem(sub, { place, viewer, kind: "city" });
    // Non-rare cities with no saved location fall back to the reference list.
    if (!city.locked && !city.location && sub.category !== "rare") {
      city.location = lookupCity(mapSlug, sub.name);
      if (city.location) city.locationApprox = true;
    }
    out.push(city);
    for (const a of sub.attractions || []) {
      if (a.status !== "approved") continue;
      out.push(
        serializeItem(a, {
          place,
          subplace: sub,
          viewer,
          kind: "attraction",
          parentLocked: city.locked,
        }),
      );
    }
  }
  return out;
}

function stats(items) {
  // types: per place-category counts, split by popularity, e.g.
  // { cafe: { total: 3, popular: 1, underrated: 2, rare: 0 } }.
  const s = { total: items.length, popular: 0, underrated: 0, rare: 0, cities: 0, rated: 0, avgRating: 0, types: {} };
  let sum = 0;
  for (const it of items) {
    s[it.category] = (s[it.category] || 0) + 1;
    if (it.placeCategory) {
      const t = (s.types[it.placeCategory] ||= { total: 0, popular: 0, underrated: 0, rare: 0 });
      t.total += 1;
      t[it.category] = (t[it.category] || 0) + 1;
    }
    if (it.kind === "city") s.cities += 1;
    if (!it.locked && it.totalRatings > 0) {
      s.rated += 1;
      sum += it.avgRating;
    }
  }
  s.avgRating = s.rated ? Math.round((sum / s.rated) * 10) / 10 : 0;
  return s;
}

/**
 * Homepage data: per-state stats keyed by map slug, plus a list of places
 * for the carousel (best rated first, locked rare teasers included).
 */
export async function getIndiaOverview(viewer) {
  const places = await loadPlaces();

  const states = {};
  let all = [];
  for (const place of places) {
    const mapSlug = mapSlugFor(place);
    if (!mapSlug) continue;
    const items = itemsOf(place, viewer, mapSlug);
    states[mapSlug] = {
      mapSlug,
      slug: place.slug,
      name: place.name,
      image: place.image || null,
      description: place.description || null,
      stats: stats(items),
    };
    all = all.concat(items.map((it) => ({ ...it, mapSlug })));
  }

  all.sort((a, b) => {
    if (a.locked !== b.locked) return a.locked ? 1 : -1;
    return (b.avgRating || 0) - (a.avgRating || 0) || (b.totalRatings || 0) - (a.totalRatings || 0);
  });

  // Everything visible, for the search box under the map (by name,
  // description or category).
  const searchable = all
    .filter((it) => !it.locked)
    .map((it) => ({
      id: it.id,
      kind: it.kind,
      name: it.name,
      description: it.description,
      stateSlug: it.stateSlug,
      placeCategory: it.placeCategory,
    }));

  // Every place with a known location, as a small marker on the country map.
  // Locked rare places are left out here (they only appear as areas inside
  // the state explorer).
  const markers = all
    .filter((it) => !it.locked && it.location)
    .map((it) => ({
      id: it.id,
      name: it.name,
      category: it.category,
      placeCategory: it.placeCategory,
      mapSlug: it.mapSlug,
      kind: it.kind,
      lat: it.location.lat,
      lng: it.location.lng,
    }));

  // The carousel: the best 60 overall, plus the best few of every category so
  // picking a category in the filter always has something to show.
  const picked = new Set();
  const perType = {};
  const carousel = [];
  all.forEach((it, i) => {
    const t = it.placeCategory;
    const keep = i < 60 || (t && (perType[t] || 0) < 12);
    if (t) perType[t] = (perType[t] || 0) + 1;
    if (keep && !picked.has(it.id)) {
      picked.add(it.id);
      carousel.push(it);
    }
  });

  return { states, places: carousel, searchable, markers };
}

/**
 * Every place for the street-level map, across all states. Locked rare places
 * come back from serializeItem as anonymous teasers with only `approx` (a
 * stored, randomly offset point), never their real location.
 */
export async function getMapPoints(viewer, { bbox = null } = {}) {
  const places = await loadPlaces();
  const items = [];
  for (const place of places) {
    const mapSlug = mapSlugFor(place);
    if (!mapSlug) continue;
    for (const it of itemsOf(place, viewer, mapSlug)) {
      // The point a visitor is allowed to see: the blurred area for a locked
      // rare place, the real spot otherwise. The viewport filter only ever
      // looks at this, so it can't reveal more than the map already shows.
      const at = it.locked ? it.approx : it.location;
      if (!at) continue;
      if (bbox && !inBox(bbox, at)) continue;
      // Tip pins are only needed on the place page; keep a count for the card.
      const { tipPins, ...rest } = it;
      items.push({ ...rest, mapSlug, tipCount: tipPins?.length || 0 });
    }
  }
  return { items, rareRadiusKm: RARE_APPROX_RADIUS_KM };
}

function inBox([w, s, e, n], { lat, lng }) {
  return lat >= s && lat <= n && lng >= w && lng <= e;
}

/**
 * Parse "w,s,e,n" (degrees) from a query string. Returns null for a missing
 * or malformed box, which callers treat as "everything".
 */
export function parseBbox(raw) {
  if (!raw || typeof raw !== "string" || raw.length > 100) return null;
  const v = raw.split(",").map(Number);
  if (v.length !== 4 || !v.every(Number.isFinite)) return null;
  const [w, s, e, n] = v;
  if (w >= e || s >= n || s < -90 || n > 90 || w < -180 || e > 180) return null;
  return v;
}

/** State explorer data for one map slug. */
export async function getStateExplorer(mapSlug, viewer) {
  if (!STATE_CITIES[mapSlug]) return null;
  const places = await loadPlaces();
  const place = places.find((p) => mapSlugFor(p) === mapSlug);

  const items = place ? itemsOf(place, viewer, mapSlug) : [];
  return {
    mapSlug,
    slug: place?.slug || null,
    name: place?.name || null,
    image: place?.image || null,
    description: place?.description || null,
    stats: stats(items),
    referenceCities: STATE_CITIES[mapSlug],
    items: items.map((it) => ({ ...it, mapSlug })),
    rareRadiusKm: RARE_APPROX_RADIUS_KM,
  };
}

// ── Nearby ──────────────────────────────────────────────────────────────

function haversineKm(a, b) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Places near a point that `viewer` may see. Locked rare places are left out
 * entirely: even a distance would help someone triangulate them.
 * Widens the radius once if nothing is close.
 */
export async function getNearby(viewer, point, { radiusKm = 30, wideKm = 80, excludeIds = [], limit = 12 } = {}) {
  const places = await loadPlaces();
  const skip = new Set(excludeIds.map(String));
  const all = [];
  for (const place of places) {
    const mapSlug = mapSlugFor(place);
    if (!mapSlug) continue;
    for (const it of itemsOf(place, viewer, mapSlug)) {
      if (it.locked || !it.location || skip.has(it.id)) continue;
      all.push({ ...it, mapSlug, km: haversineKm(point, it.location) });
    }
  }
  all.sort((a, b) => a.km - b.km);
  let radius = radiusKm;
  let items = all.filter((i) => i.km <= radius);
  if (items.length === 0 && wideKm > radiusKm) {
    radius = wideKm;
    items = all.filter((i) => i.km <= radius);
  }
  const counts = { popular: 0, underrated: 0, rare: 0 };
  for (const i of items) counts[i.category] = (counts[i.category] || 0) + 1;
  return {
    radiusKm: radius,
    total: items.length,
    counts,
    items: items.slice(0, limit).map(({ tipPins, ...i }) => ({ ...i, km: Math.round(i.km * 10) / 10 })),
  };
}

/** Location of a subplace (or attraction, falling back to its subplace). */
export function locationOf(place, sub, attraction) {
  const ll = (p) => (p?.coordinates?.length === 2 ? { lat: p.coordinates[1], lng: p.coordinates[0] } : null);
  return (
    (attraction && ll(attraction.location)) ||
    ll(sub?.location) ||
    (sub && lookupCity(mapSlugFor(place), sub.name)) ||
    null
  );
}
