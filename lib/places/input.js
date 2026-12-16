// lib/places/input.js
// Parsing of the optional discovery fields on submissions and admin edits.
import { makeApproxLocation } from "./approx.js";
import { isPlaceCategory } from "./placeCategories.js";

export const CATEGORIES = ["popular", "underrated", "rare"];
export const PLACE_TYPES = ["area", "spot"];

// Rough bounding box of India incl. islands; rejects obvious typos / swapped lat-lng.
const IN_BOUNDS = (lat, lng) => lat >= 6 && lat <= 37.5 && lng >= 68 && lng <= 97.5;

/**
 * Returns { ok, value, message }. value holds only the fields that were sent:
 * { category?, placeCategory?, placeType?, location? }. A placeCategory of
 * "none" clears it (value.placeCategory === null).
 */
export function parseDiscoveryInput(body, { allowRare = true } = {}) {
  const value = {};

  if (body.category !== undefined && body.category !== null && body.category !== "") {
    if (!CATEGORIES.includes(body.category)) {
      return { ok: false, message: "Category must be popular, underrated or rare." };
    }
    if (body.category === "rare" && !allowRare) {
      return { ok: false, message: "Rare can't be chosen here." };
    }
    value.category = body.category;
  }

  if (body.placeCategory !== undefined && body.placeCategory !== null && body.placeCategory !== "") {
    if (body.placeCategory === "none") value.placeCategory = null;
    else if (!isPlaceCategory(body.placeCategory)) {
      return { ok: false, message: "Please pick a category from the list." };
    } else value.placeCategory = body.placeCategory;
  }

  if (body.placeType !== undefined && body.placeType !== null && body.placeType !== "") {
    if (!PLACE_TYPES.includes(body.placeType)) {
      return { ok: false, message: "Type must be area or spot." };
    }
    value.placeType = body.placeType;
  }

  const hasLat = body.lat !== undefined && body.lat !== null && body.lat !== "";
  const hasLng = body.lng !== undefined && body.lng !== null && body.lng !== "";
  if (hasLat || hasLng) {
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !IN_BOUNDS(lat, lng)) {
      return { ok: false, message: "Location must be a latitude/longitude inside India." };
    }
    value.location = {
      type: "Point",
      coordinates: [Math.round(lng * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5],
    };
  }

  return { ok: true, value };
}

/**
 * Applies parsed fields to a city/attraction subdocument and keeps the public
 * approximate point in sync (only regenerated when the exact point moves).
 */
export function applyDiscovery(item, value) {
  const moved =
    value.location &&
    JSON.stringify(value.location.coordinates) !==
      JSON.stringify(item.location?.coordinates);
  if (value.category) item.category = value.category;
  if (value.placeCategory !== undefined) item.placeCategory = value.placeCategory || undefined;
  // Only cities/areas (subplaces) have a type; attractions are always spots.
  if (value.placeType && "attractions" in item) item.placeType = value.placeType;
  if (value.location) item.location = value.location;
  if (item.location?.coordinates?.length === 2 && (moved || !item.approxLocation?.coordinates?.length)) {
    item.approxLocation = makeApproxLocation(item.location);
  }
}
