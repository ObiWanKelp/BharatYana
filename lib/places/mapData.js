// lib/places/mapData.js
//
// Read models for the interactive map. Everything returned here has already
// been through lib/places/visibility.js, so it is safe to send to the browser.
import Place from "@/models/Place";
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

const PUBLIC_FIELDS =
  "name slug image description status " +
  "subplaces._id subplaces.name subplaces.image subplaces.description subplaces.status " +
  "subplaces.placeType subplaces.tips subplaces.category subplaces.location subplaces.approxLocation subplaces.createdBy " +
  "subplaces.avgRating subplaces.totalRatings subplaces.visits subplaces.favourites subplaces.photos " +
  "subplaces.attractions._id subplaces.attractions.name subplaces.attractions.image " +
  "subplaces.attractions.description subplaces.attractions.status subplaces.attractions.category " +
  "subplaces.attractions.location subplaces.attractions.approxLocation subplaces.attractions.createdBy " +
  "subplaces.attractions.avgRating subplaces.attractions.totalRatings subplaces.attractions.visits " +
  "subplaces.attractions.favourites subplaces.attractions.photos subplaces.attractions.tips";

// The approved-places read is shared by every map request. Cache it briefly
// per server instance so a burst of visitors costs one database query.
// Moderation changes show up within CACHE_MS.
const CACHE_MS = 30_000;
let cache = { at: 0, promise: null };

export function invalidateMapCache() {
  cache = { at: 0, promise: null };
}

function loadPlaces() {
  if (!cache.promise || Date.now() - cache.at > CACHE_MS) {
    const promise = Place.find({ status: "approved" }).select(PUBLIC_FIELDS).lean().exec();
    cache = { at: Date.now(), promise };
    promise.catch(() => invalidateMapCache());
  }
  return cache.promise;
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
  const s = { total: items.length, popular: 0, underrated: 0, rare: 0, cities: 0, rated: 0, avgRating: 0 };
  let sum = 0;
  for (const it of items) {
    s[it.category] = (s[it.category] || 0) + 1;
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

  const cities = all
    .filter((it) => it.kind === "city" && !it.locked)
    .map((it) => ({ id: it.id, name: it.name, description: it.description, stateSlug: it.stateSlug }));

  // Every place with a known location, as a small marker on the country map.
  // Locked rare places are left out here (they only appear as areas inside
  // the state explorer).
  const markers = all
    .filter((it) => !it.locked && it.location)
    .map((it) => ({
      id: it.id,
      name: it.name,
      category: it.category,
      mapSlug: it.mapSlug,
      kind: it.kind,
      lat: it.location.lat,
      lng: it.location.lng,
    }));

  return { states, places: all.slice(0, 60), cities, markers };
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
