// lib/places/profile.js
// Traveller profiles and badges, computed from the shared places cache.
// Only states (not exact places) are shown for visits, to keep people's
// movements private; contributions are listed because they are public anyway.
import mongoose from "mongoose";
import User from "@/models/User";
import { loadPlaces } from "./cache";
import { mapSlugFor } from "./mapData";
import { serializeItem, RARE_UNLOCK_CONTRIBUTIONS } from "./visibility";

const NORTHEAST = ["arunachal-pradesh", "assam", "manipur", "meghalaya", "mizoram", "nagaland", "sikkim", "tripura"];

const has = (arr, uid, field = "user") => (arr || []).some((x) => String(x?.[field]?._id || x?.[field]) === uid);

export async function getActivity(userId, viewer) {
  const uid = String(userId);
  const places = await loadPlaces();
  const a = {
    contributions: [],
    gemContributions: 0,
    visitedStates: new Set(),
    contributedStates: new Set(),
    visits: 0,
    saved: 0,
    tips: 0,
    photos: 0,
    ratings: 0,
  };

  for (const place of places) {
    const mapSlug = mapSlugFor(place);
    for (const sub of place.subplaces || []) {
      const entries = [{ item: sub, kind: "city", parent: null }].concat(
        (sub.attractions || []).map((x) => ({ item: x, kind: "attraction", parent: sub })),
      );
      for (const { item, kind, parent } of entries) {
        if (item.status !== "approved") continue;
        if (parent && parent.status !== "approved") continue;
        if (String(item.createdBy) === uid) {
          a.contributedStates.add(mapSlug);
          if (item.category === "underrated" || item.category === "rare") a.gemContributions++;
          const s = serializeItem(item, { place, subplace: parent, viewer, kind });
          if (!s.locked) a.contributions.push({ ...s, mapSlug });
        }
        if (has(item.visits, uid)) {
          a.visits++;
          if (mapSlug) a.visitedStates.add(mapSlug);
        }
        if (has(item.favourites, uid)) a.saved++;
        if (has(item.ratings, uid)) a.ratings++;
        a.tips += (item.tips || []).filter((t) => String(t.user) === uid).length;
        a.photos += (item.photos || []).filter((p) => p.status !== "pending" && String(p.uploadedBy) === uid).length;
      }
    }
  }

  // Contributing a place counts as having been to that state.
  for (const s of a.contributedStates) if (s) a.visitedStates.add(s);
  return a;
}

/** Badge definitions: each has a goal and a current value. */
export function badgesFor(a) {
  const states = a.visitedStates.size;
  const ne = NORTHEAST.filter((s) => a.visitedStates.has(s)).length;
  const approved = a.contributions.length;
  const b = (id, title, description, value, goal) => ({
    id,
    title,
    description,
    value: Math.min(value, goal),
    goal,
    earned: value >= goal,
  });
  return [
    b("first-step", "First step", "Get your first recommendation approved", approved, 1),
    b("rare-seeker", "Rare seeker", `Get ${RARE_UNLOCK_CONTRIBUTIONS} recommendations approved and unlock rare places`, approved, Math.max(1, RARE_UNLOCK_CONTRIBUTIONS)),
    b("gem-hunter", "Hidden-gem hunter", "Recommend 3 underrated or rare places", a.gemContributions, 3),
    b("explorer", "Explorer", "Visit places in 5 states", states, 5),
    b("wanderer", "Wanderer", "Visit places in 12 states", states, 12),
    b("all-india", "All India", "Visit places in 25 states and UTs", states, 25),
    b("northeast", "Seven sisters and Sikkim", "Visit 4 northeastern states", ne, 4),
    b("tip-giver", "Local knowledge", "Share 5 tips", a.tips, 5),
    b("photographer", "Photographer", "Add 5 photos", a.photos, 5),
  ];
}

export async function getTravellerProfile(userId, viewer) {
  if (!mongoose.Types.ObjectId.isValid(userId)) return null;
  const user = await User.findById(userId).select("name picture createdAt").lean();
  if (!user) return null;
  const activity = await getActivity(userId, viewer);
  return {
    id: String(user._id),
    name: user.name,
    picture: user.picture || null,
    joined: user.createdAt ? new Date(user.createdAt).toISOString() : null,
    visitedStates: [...activity.visitedStates],
    stats: {
      contributions: activity.contributions.length,
      states: activity.visitedStates.size,
      tips: activity.tips,
      photos: activity.photos,
      visits: activity.visits,
    },
    badges: badgesFor(activity),
    contributions: activity.contributions.slice(0, 24),
  };
}
