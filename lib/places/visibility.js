// lib/places/visibility.js
//
// The single place that decides what a viewer may see about a city or
// attraction. Every public read (pages, API routes, map data) must go through
// these helpers so rare places never leak their name, photos, text or exact
// coordinates to someone who hasn't unlocked them.
import mongoose from "mongoose";
import Place from "@/models/Place";
import { getCurrentUser } from "@/lib/getCurrentUser";

// How many approved contributions (cities or attractions a user submitted and
// an admin approved) unlock rare places. Override with RARE_UNLOCK_CONTRIBUTIONS.
export const RARE_UNLOCK_CONTRIBUTIONS = Math.max(
  0,
  Number.parseInt(process.env.RARE_UNLOCK_CONTRIBUTIONS ?? "3", 10) || 0,
);

export async function countApprovedContributions(userId) {
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) return 0;
  const uid = new mongoose.Types.ObjectId(String(userId));
  const [row] = await Place.aggregate([
    { $match: { status: "approved" } },
    { $unwind: "$subplaces" },
    {
      $project: {
        sub: {
          $cond: [
            {
              $and: [
                { $eq: ["$subplaces.createdBy", uid] },
                { $eq: ["$subplaces.status", "approved"] },
              ],
            },
            1,
            0,
          ],
        },
        attr: {
          $size: {
            $filter: {
              input: { $ifNull: ["$subplaces.attractions", []] },
              as: "a",
              cond: {
                $and: [
                  { $eq: ["$$a.createdBy", uid] },
                  { $eq: ["$$a.status", "approved"] },
                ],
              },
            },
          },
        },
      },
    },
    { $group: { _id: null, n: { $sum: { $add: ["$sub", "$attr"] } } } },
  ]);
  return row?.n ?? 0;
}

/**
 * Who is looking, and whether they have unlocked rare places.
 * Unlock is read from the database on every request (never from the JWT),
 * so it can't be forged and changes take effect immediately.
 */
export async function getViewer() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      rareUnlocked: false,
      contributions: 0,
      required: RARE_UNLOCK_CONTRIBUTIONS,
    };
  }
  if (user.role === "admin") {
    return { user, rareUnlocked: true, contributions: null, required: 0 };
  }
  const contributions = await countApprovedContributions(user.id);
  return {
    user,
    rareUnlocked: contributions >= RARE_UNLOCK_CONTRIBUTIONS,
    contributions,
    required: RARE_UNLOCK_CONTRIBUTIONS,
  };
}

/** The part of the viewer that is safe to send to the browser. */
export function publicViewer(viewer) {
  return {
    loggedIn: Boolean(viewer.user),
    rareUnlocked: viewer.rareUnlocked,
    contributions: viewer.contributions,
    required: viewer.required,
  };
}

/** True when the viewer may see everything about this city/attraction. */
export function canSeeItem(item, viewer) {
  if (!item) return false;
  if (item.category !== "rare") return true;
  if (viewer?.rareUnlocked) return true;
  // The person who submitted a rare place can always see it.
  return Boolean(
    viewer?.user && item.createdBy && String(item.createdBy) === String(viewer.user.id),
  );
}

const toLatLng = (point) =>
  point?.coordinates?.length === 2
    ? { lat: point.coordinates[1], lng: point.coordinates[0] }
    : null;

/**
 * Public shape of a city or attraction for lists, map markers and cards.
 * Locked rare places come back as an anonymous teaser: an opaque id, the
 * state, an approximate area, and nothing that identifies the spot.
 */
export function serializeItem(
  item,
  { place, subplace = null, viewer, kind, parentLocked = false },
) {
  // Anything inside a locked rare city is locked too: its name and link would
  // reveal the city.
  const visible = !parentLocked && canSeeItem(item, viewer);

  if (!visible) {
    return {
      kind,
      locked: true,
      category: "rare",
      // Opaque, stable id so the UI can key the teaser without exposing the real one.
      id: lockedId(item._id),
      stateName: place.name,
      stateSlug: place.slug,
      approx: toLatLng(item.approxLocation),
    };
  }

  const id = item._id.toString();
  const href =
    kind === "attraction"
      ? `/places/${place.slug}/${subplace._id}/${id}`
      : `/places/${place.slug}/${id}`;

  return {
    kind,
    locked: false,
    id,
    href,
    name: item.name,
    description: item.description || null,
    image: item.image || item.photos?.[0]?.url || null,
    category: item.category || "popular",
    avgRating: item.avgRating || 0,
    totalRatings: item.totalRatings || 0,
    totalVisits: item.visits?.length || 0,
    totalFavourites: item.favourites?.length || 0,
    stateName: place.name,
    stateSlug: place.slug,
    cityName: subplace?.name || null,
    location: toLatLng(item.location),
  };
}

// A short one-way tag for locked items (not reversible to the ObjectId).
function lockedId(objectId) {
  const s = String(objectId);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `rare-${(h >>> 0).toString(36)}`;
}

/**
 * A random point 6–15 km from `point`, for the public "somewhere around here"
 * circle of a rare place. Call once when the exact location is set and store
 * the result; never recompute per request.
 */
export function makeApproxLocation(point) {
  const [lng, lat] = point.coordinates;
  const distanceKm = 6 + Math.random() * 9;
  const bearing = Math.random() * 2 * Math.PI;
  const dLat = (distanceKm / 111.32) * Math.cos(bearing);
  const dLng =
    (distanceKm / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.sin(bearing);
  const round = (n) => Math.round(n * 100) / 100; // ~1 km precision is plenty
  return { type: "Point", coordinates: [round(lng + dLng), round(lat + dLat)] };
}

/** Radius in km of the public circle drawn around a locked rare place. */
export const RARE_APPROX_RADIUS_KM = 20;
