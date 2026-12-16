// lib/places/cache.js
// One short-lived, per-instance cache of all approved places (public fields
// plus the ids needed for counts). Shared by the map, contribution counts and
// traveller profiles so a page costs at most one database read.
import Place from "@/models/Place";

const PUBLIC_FIELDS =
  "name slug image description status " +
  "subplaces._id subplaces.name subplaces.image subplaces.description subplaces.status " +
  "subplaces.placeType subplaces.tips subplaces.category subplaces.placeCategory subplaces.location subplaces.approxLocation subplaces.createdBy " +
  "subplaces.avgRating subplaces.totalRatings subplaces.visits subplaces.favourites subplaces.photos " +
  "subplaces.attractions._id subplaces.attractions.name subplaces.attractions.image " +
  "subplaces.attractions.description subplaces.attractions.status subplaces.attractions.category subplaces.attractions.placeCategory " +
  "subplaces.attractions.location subplaces.attractions.approxLocation subplaces.attractions.createdBy " +
  "subplaces.attractions.avgRating subplaces.attractions.totalRatings subplaces.attractions.visits " +
  "subplaces.attractions.favourites subplaces.attractions.photos subplaces.attractions.tips " +
  "subplaces.ratings.user subplaces.attractions.ratings.user subplaces.comments.user subplaces.attractions.comments.user";

// The approved-places read is shared by every map request. Cache it briefly
// per server instance so a burst of visitors costs one database query.
// Moderation changes show up within CACHE_MS.
const CACHE_MS = 30_000;
let cache = { at: 0, promise: null };

export function invalidateMapCache() {
  cache = { at: 0, promise: null };
}

export function loadPlaces() {
  if (!cache.promise || Date.now() - cache.at > CACHE_MS) {
    const promise = Place.find({ status: "approved" }).select(PUBLIC_FIELDS).lean().exec();
    cache = { at: Date.now(), promise };
    promise.catch(() => invalidateMapCache());
  }
  return cache.promise;
}

