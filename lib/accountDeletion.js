// lib/accountDeletion.js
// Deleting an account. Removes the person's login, sessions, photos,
// comments, tips, ratings, saved and visited lists, and the reports and
// removal requests they filed. Places they recommended stay on the site with
// no author (Adi's decision, Dec 2026), so other travellers' photos and
// comments inside them survive.
import Place from "@/models/Place";
import User from "@/models/User";
import { endAllSessions } from "@/lib/session";
import Report from "@/models/Report";
import RemovalRequest from "@/models/RemovalRequest";
import { removeComment } from "@/lib/places/comments";
import { invalidateMapCache } from "@/lib/places/cache";

const same = (a, b) => a != null && b != null && String(a) === String(b);

/** Strips one user's activity from a city/spot/attraction. Returns true if anything changed. */
function scrubItem(place, item, userId, isAttraction) {
  let changed = false;
  const keep = (arr) => {
    if (!arr?.length) return arr;
    const next = arr.filter((x) => !same(x.user, userId));
    if (next.length !== arr.length) changed = true;
    return next;
  };

  const ratingsBefore = item.ratings?.length || 0;
  item.ratings = keep(item.ratings);
  if ((item.ratings?.length || 0) !== ratingsBefore) {
    if (isAttraction) place.recomputeAttractionRating(item);
    else place.recomputeSubplaceRating(item);
  }
  item.visits = keep(item.visits);
  item.favourites = keep(item.favourites);
  if (item.tips?.length) item.tips = keep(item.tips);

  if (item.photos?.length) {
    const photos = item.photos.filter((p) => !same(p.uploadedBy, userId));
    if (photos.length !== item.photos.length) {
      item.photos = photos;
      changed = true;
    }
  }

  // Comments: their own are removed (or blanked when others replied), and
  // their likes on other people's comments are taken back.
  const mine = (item.comments || []).filter((c) => same(c.user, userId) && !c.deleted).map((c) => c._id);
  for (const id of mine) {
    const c = item.comments.id(id);
    if (c && !c.deleted) {
      removeComment(item.comments, c);
      changed = true;
    }
  }
  for (const c of item.comments || []) {
    if (c.likes?.some((u) => same(u, userId))) {
      const likes = c.likes.filter((u) => !same(u, userId));
      c.likes = likes.length ? likes : undefined;
      changed = true;
    }
  }

  if (same(item.createdBy, userId)) {
    item.createdBy = undefined;
    changed = true;
  }
  return changed;
}

/** Can this account be deleted? The last admin can't delete themselves. */
export async function canDeleteAccount(userId) {
  const user = await User.findById(userId).select("role").lean();
  if (!user) return { ok: false, status: 404, message: "Account not found." };
  if (user.role === "admin") {
    const admins = await User.countDocuments({ role: "admin" });
    if (admins <= 1) {
      return { ok: false, status: 409, message: "You're the only admin. Make someone else an admin before deleting this account." };
    }
  }
  return { ok: true };
}

export async function deleteAccount(userId) {
  const id = String(userId);
  const paths = [
    "createdBy",
    "subplaces.createdBy", "subplaces.ratings.user", "subplaces.visits.user", "subplaces.favourites.user",
    "subplaces.tips.user", "subplaces.photos.uploadedBy", "subplaces.comments.user", "subplaces.comments.likes",
    "subplaces.attractions.createdBy", "subplaces.attractions.ratings.user", "subplaces.attractions.visits.user",
    "subplaces.attractions.favourites.user", "subplaces.attractions.tips.user",
    "subplaces.attractions.photos.uploadedBy", "subplaces.attractions.comments.user",
    "subplaces.attractions.comments.likes",
  ];
  const places = await Place.find({ $or: paths.map((p) => ({ [p]: id })) });

  let touched = 0;
  for (const place of places) {
    let changed = false;
    if (same(place.createdBy, id)) {
      place.createdBy = undefined;
      changed = true;
    }
    for (const sub of place.subplaces) {
      if (scrubItem(place, sub, id, false)) changed = true;
      for (const a of sub.attractions || []) if (scrubItem(place, a, id, true)) changed = true;
    }
    if (changed) {
      await place.save();
      touched++;
    }
  }

  await Promise.all([
    endAllSessions(id),
    Report.deleteMany({ reporter: id }),
    RemovalRequest.deleteMany({ requester: id }),
  ]);
  await User.deleteOne({ _id: id });
  invalidateMapCache();
  return { placesUpdated: touched };
}
