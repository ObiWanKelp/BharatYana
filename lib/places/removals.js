// lib/places/removals.js
// "Remove my post" requests: people ask for something they posted to be
// taken down, and an admin approves or declines it.
import mongoose from "mongoose";
import Place from "@/models/Place";
import RemovalRequest, { REMOVAL_TARGETS } from "@/models/RemovalRequest";

const isId = (v) => typeof v === "string" && mongoose.Types.ObjectId.isValid(v);
const same = (a, b) => a != null && b != null && String(a) === String(b);

export function parseRemoval(body) {
  const b = body && typeof body === "object" ? body : {};
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  const v = {
    targetType: str(b.targetType),
    slug: str(b.slug),
    subId: str(b.subId),
    attractionId: str(b.attractionId) || undefined,
    photoId: str(b.photoId) || undefined,
    reason: str(b.reason).slice(0, 500),
  };
  if (!REMOVAL_TARGETS.includes(v.targetType)) return { error: "Unknown item." };
  if (!v.slug || v.slug.length > 120 || !isId(v.subId)) return { error: "Unknown place." };
  if (v.targetType === "attraction" && !isId(v.attractionId)) return { error: "Unknown place." };
  if (v.attractionId && !isId(v.attractionId)) return { error: "Unknown place." };
  if (v.targetType === "photo" && !isId(v.photoId)) return { error: "Unknown photo." };
  return { value: v };
}

/** Finds the item and checks `user` posted it. Returns { place, sub, item, target } or { status, message }. */
async function findOwn(user, v) {
  const place = await Place.findOne({ slug: v.slug });
  const sub = place?.subplaces.id(v.subId);
  const parent = v.attractionId ? sub?.attractions.id(v.attractionId) : sub;
  // Pending and approved posts can be taken down; rejected ones are already gone.
  if (!parent || parent.status === "rejected" || sub.status === "rejected") {
    return { status: 404, message: "That post is no longer there." };
  }
  if (v.targetType === "photo") {
    const photo = parent.photos?.id(v.photoId);
    if (!photo) return { status: 404, message: "That photo is no longer there." };
    if (!same(photo.uploadedBy, user.id)) return { status: 403, message: "You can only ask to remove photos you added." };
    return { place, sub, item: parent, target: photo };
  }
  if (v.targetType === "subplace" && v.attractionId) return { status: 400, message: "Unknown item." };
  if (!same(parent.createdBy, user.id)) return { status: 403, message: "You can only ask to remove places you recommended." };
  return { place, sub, item: parent, target: parent };
}

/** Creates a removal request. Returns { status, message }. */
export async function createRemoval(user, v) {
  const found = await findOwn(user, v);
  if (found.status) return found;
  const { place, sub, item, target } = found;
  const where = [v.attractionId ? sub.name : null, place.name].filter(Boolean).join(", ");
  try {
    await RemovalRequest.create({
      requester: user.id,
      targetType: v.targetType,
      targetId: target._id,
      place: place._id,
      subplace: sub._id,
      attraction: v.attractionId,
      reason: v.reason || undefined,
      snapshot: {
        name: (v.targetType === "photo" ? `Photo of ${item.name}` : item.name).slice(0, 200),
        where: where.slice(0, 300),
        url: v.targetType === "photo" ? target.url : item.image || undefined,
      },
    });
  } catch (e) {
    if (e?.code === 11000) return { status: 200, message: "You've already asked for this to be removed. An admin will look at it soon." };
    throw e;
  }
  return { status: 201, message: "Sent. An admin will review it and take it down." };
}

/** Admin: approve (take it down) or decline a request. Returns { status, message }. */
export async function resolveRemoval(id, action, adminId) {
  const req = await RemovalRequest.findById(id);
  if (!req) return { status: 404, message: "Not found." };
  if (req.status !== "open") return { status: 409, message: "Already handled." };

  if (action === "approve") {
    const place = await Place.findById(req.place);
    const sub = place?.subplaces.id(req.subplace);
    const parent = req.attraction ? sub?.attractions.id(req.attraction) : sub;
    if (req.targetType === "photo") {
      parent?.photos?.id(req.targetId)?.deleteOne();
    } else if (parent) {
      // Hidden everywhere, but kept in the database so it can be restored.
      parent.status = "rejected";
    }
    if (place) await place.save();
  }

  req.status = action === "approve" ? "approved" : "declined";
  req.resolvedBy = adminId;
  req.resolvedAt = new Date();
  await req.save();
  return { status: 200, message: action === "approve" ? "Removed." : "Declined." };
}

/** Open requests for the admin panel, oldest first. */
export async function openRemovals() {
  const list = await RemovalRequest.find({ status: "open" })
    .sort({ createdAt: 1 })
    .populate("requester", "name")
    .lean();
  // How many other people's places sit inside a city that would be hidden.
  const placeIds = [...new Set(list.map((r) => String(r.place)))];
  const places = placeIds.length
    ? await Place.find({ _id: { $in: placeIds } }).select("slug subplaces._id subplaces.attractions._id subplaces.attractions.status subplaces.attractions.createdBy").lean()
    : [];
  const byId = new Map(places.map((p) => [String(p._id), p]));
  return list.map((r) => {
    const p = byId.get(String(r.place));
    const sub = p?.subplaces.find((s) => same(s._id, r.subplace));
    const others =
      r.targetType === "subplace"
        ? (sub?.attractions || []).filter((a) => a.status !== "rejected" && !same(a.createdBy, r.requester?._id)).length
        : 0;
    const href = p
      ? `/places/${p.slug}/${r.subplace}${r.attraction ? `/${r.attraction}` : ""}`
      : null;
    return {
      _id: String(r._id),
      targetType: r.targetType,
      name: r.snapshot?.name || "A post",
      where: r.snapshot?.where || "",
      url: r.snapshot?.url || null,
      reason: r.reason || "",
      requester: r.requester ? { _id: String(r.requester._id), name: r.requester.name } : null,
      createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : null,
      href,
      othersInside: others,
    };
  });
}
