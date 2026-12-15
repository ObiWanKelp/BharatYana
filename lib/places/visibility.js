// lib/places/visibility.js
//
// The single place that decides what a viewer may see about a city or
// attraction. Every public read (pages, API routes, map data) must go through
// these helpers so rare places never leak their name, photos, text or exact
// coordinates to someone who hasn't unlocked them.
import mongoose from "mongoose";
import Place from "@/models/Place";
import { getCurrentUser, isAdmin } from "@/lib/getCurrentUser";
export { makeApproxLocation } from "./approx.js";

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
  if (await isAdmin(user)) {
    return { user, isAdmin: true, rareUnlocked: true, contributions: null, required: 0 };
  }
  const contributions = await countApprovedContributions(user.id);
  return {
    user,
    isAdmin: false,
    rareUnlocked: contributions >= RARE_UNLOCK_CONTRIBUTIONS,
    contributions,
    required: RARE_UNLOCK_CONTRIBUTIONS,
  };
}

/** Tips on a city/attraction, newest first, ready for the page. */
export function serializeTips(item) {
  return (item.tips || [])
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((t) => ({
      _id: t._id.toString(),
      text: t.text,
      photo: t.photo || null,
      location: toLatLng(t.location),
      createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : null,
      user: {
        _id: t.user?._id?.toString() || t.user?.toString(),
        name: t.user?.name || "Traveller",
      },
    }));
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
    placeType: kind === "attraction" ? "spot" : item.placeType || "area",
    avgRating: item.avgRating || 0,
    totalRatings: item.totalRatings || 0,
    totalVisits: item.visits?.length || 0,
    totalFavourites: item.favourites?.length || 0,
    stateName: place.name,
    stateSlug: place.slug,
    cityName: subplace?.name || null,
    location: toLatLng(item.location),
    // Pinned tips (spots only), drawn as small markers when zoomed in.
    tipPins: (item.tips || [])
      .filter((t) => t.location?.coordinates?.length === 2)
      .slice(-30)
      .map((t) => ({
        id: t._id.toString(),
        text: t.text.length > 90 ? `${t.text.slice(0, 87)}…` : t.text,
        ...toLatLng(t.location),
      })),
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

/** Radius in km of the public circle drawn around a locked rare place. */
export const RARE_APPROX_RADIUS_KM = 20;
