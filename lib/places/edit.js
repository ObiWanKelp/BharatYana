// lib/places/edit.js
// Editing and deleting a city/spot (subplace) or a place inside it
// (attraction). The person who recommended it can change its words, photo,
// pin and categories; admins can change everything, including type and
// review status.
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { getCurrentUser, unverifiedResponse, isAdmin } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { parseDiscoveryInput, applyDiscovery } from "@/lib/places/input";
import { isAllowedImageUrl, optimiseImageUrl } from "@/lib/security/images";
import { invalidateMapCache } from "@/lib/places/cache";
import { createRemoval } from "@/lib/places/removals";

const json = (body, status = 200) => Response.json(body, { status });
const isId = (v) => typeof v === "string" && mongoose.Types.ObjectId.isValid(v);
const same = (a, b) => a != null && b != null && String(a) === String(b);
const STATUSES = ["pending", "approved", "rejected"];

async function load(params) {
  const { slug, subId, attractionId } = await params;
  if (typeof slug !== "string" || !isId(subId) || (attractionId !== undefined && !isId(attractionId))) {
    return {};
  }
  await connectDB();
  const place = await Place.findOne({ slug });
  const sub = place?.subplaces.id(subId);
  const item = attractionId ? sub?.attractions.id(attractionId) : sub;
  return { place, sub, item, slug, subId, attractionId };
}

async function who(req) {
  const user = await getCurrentUser();
  if (!user) return { error: json({ message: "Log in first." }, 401) };
  const admin = await isAdmin(user);
  if (!admin && user.emailVerified === false) return { error: unverifiedResponse() };
  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return { error: limited };
  return { user, admin };
}

/** PATCH: { name?, description?, image?, category?, placeCategory?, lat?, lng?, placeType? (admin), status? (admin) } */
export async function editItem(req, { params }) {
  const { user, admin, error } = await who(req);
  if (error) return error;

  const { place, sub, item, attractionId } = await load(params);
  if (!item || (!admin && (item.status === "rejected" || sub.status === "rejected"))) {
    return json({ message: "That place is no longer there." }, 404);
  }
  if (!admin && !same(item.createdBy, user.id)) {
    return json({ message: "You can only edit places you recommended." }, 403);
  }

  const body = await req.json().catch(() => ({}));
  if (!body || typeof body !== "object") return json({ message: "Nothing to save." }, 400);

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length < 2 || name.length > 100) return json({ message: "Name must be 2–100 characters." }, 400);
    item.name = name;
  }
  if (body.description !== undefined) {
    const d = typeof body.description === "string" ? body.description.trim() : "";
    if (d.length > 1000) return json({ message: "Description must be under 1000 characters." }, 400);
    item.description = d || undefined;
  }
  if (body.image !== undefined) {
    if (body.image === "" || body.image === null) item.image = undefined;
    else if (!isAllowedImageUrl(body.image)) return json({ message: "Please upload the image with the uploader." }, 400);
    else item.image = optimiseImageUrl(body.image);
  }

  if (!admin && (body.placeType !== undefined || body.status !== undefined)) {
    return json({ message: "Only admins can change that." }, 403);
  }
  const parsed = parseDiscoveryInput(body);
  if (!parsed.ok) return json({ message: parsed.message }, 400);
  if (parsed.value.placeType) {
    if (attractionId && parsed.value.placeType === "area") {
      return json({ message: "Places inside an area are always spots." }, 400);
    }
    if (!attractionId && parsed.value.placeType === "spot" && item.attractions?.some((a) => a.status !== "rejected")) {
      return json({ message: "This area already has places in it, so it can't become a spot." }, 400);
    }
  }
  applyDiscovery(item, parsed.value);

  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return json({ message: "Unknown status." }, 400);
    item.status = body.status;
  }

  await place.save();
  invalidateMapCache();
  return json({ message: "Saved", item: { name: item.name, description: item.description || "", status: item.status } });
}

/** Does anyone else have photos, comments, tips or places inside this item? */
function othersInside(item, userId) {
  const by = (arr, key = "user") => (arr || []).some((x) => x[key] && !same(x[key], userId));
  if (by(item.photos, "uploadedBy") || by(item.tips)) return true;
  if ((item.comments || []).some((c) => !c.deleted && !same(c.user, userId))) return true;
  return (item.attractions || []).some((a) => a.status !== "rejected" && !same(a.createdBy, userId));
}

/**
 * DELETE: the author's own place disappears at once when nobody else has added
 * anything to it. Otherwise it goes to the admins as a removal request, so
 * other travellers' photos and comments aren't lost without a look.
 * Admins remove anything at once. Removed places are hidden (status
 * "rejected"), so an admin can restore them.
 */
export async function deleteItem(req, { params }) {
  const { user, admin, error } = await who(req);
  if (error) return error;

  const { place, sub, item, slug, subId, attractionId } = await load(params);
  if (!item || item.status === "rejected" || sub.status === "rejected") {
    return json({ message: "That place is no longer there." }, 404);
  }
  if (!admin && !same(item.createdBy, user.id)) {
    return json({ message: "You can only delete places you recommended." }, 403);
  }

  if (!admin && othersInside(item, user.id)) {
    const r = await createRemoval(user, {
      targetType: attractionId ? "attraction" : "subplace",
      slug,
      subId,
      attractionId,
      reason: "Deleted by the author (other people have added to it).",
    });
    if (r.status >= 400) return json({ message: r.message }, r.status);
    return json({ message: "Other travellers have added to this place, so an admin will review it and take it down.", requested: true }, 202);
  }

  item.status = "rejected";
  await place.save();
  invalidateMapCache();
  return json({ message: "Deleted.", deleted: true });
}
