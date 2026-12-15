// lib/places/photos.js
// Shared handlers for community photos on cities and attractions.
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { getCurrentUser, unverifiedResponse, isAdmin } from "@/lib/getCurrentUser";
import { getViewer, canSeeItem, countApprovedContributions } from "@/lib/places/visibility";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { isAllowedImageUrl, optimiseImageUrl } from "@/lib/security/images";

const MAX_PHOTOS_PER_PLACE = 60;
// Photos go live straight away for admins and for people with at least this
// many approved contributions; everyone else's wait in the admin panel.
const PHOTO_TRUST_CONTRIBUTIONS = Number(process.env.PHOTO_TRUST_CONTRIBUTIONS ?? 1);

export const isLivePhoto = (p) => p?.status !== "pending";
const json = (body, status = 200) => Response.json(body, { status });

export async function findTarget(params) {
  const { slug, subId, attractionId } = await params;
  if (
    !mongoose.Types.ObjectId.isValid(subId) ||
    (attractionId && !mongoose.Types.ObjectId.isValid(attractionId))
  ) {
    return {};
  }
  await connectDB();
  const place = await Place.findOne({ slug, status: "approved" });
  const sub = place?.subplaces.id(subId);
  if (!sub || sub.status !== "approved") return {};
  const item = attractionId ? sub.attractions.id(attractionId) : sub;
  if (!item || item.status !== "approved") return {};
  const viewer = await getViewer();
  if (!canSeeItem(sub, viewer) || !canSeeItem(item, viewer)) return {};
  return { place, item, isSpot: Boolean(attractionId) || sub.placeType === "spot" };
}

export async function addPhoto(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in to add photos." }, 401);

  const limited = await rateLimit(req, "photo", LIMITS.photo(user.id));
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  if (!isAllowedImageUrl(body.url)) {
    return json({ message: "Please upload the photo with the uploader." }, 400);
  }

  const { place, item } = await findTarget(params);
  if (!item) return json({ message: "Place not found." }, 404);

  if ((item.photos?.length || 0) >= MAX_PHOTOS_PER_PLACE) {
    return json({ message: "This place already has the maximum number of photos." }, 400);
  }
  const url = optimiseImageUrl(body.url);
  if (item.photos.some((p) => p.url === url)) {
    return json({ message: "That photo is already here." }, 409);
  }

  const trusted =
    (await isAdmin(user)) || (await countApprovedContributions(user.id)) >= PHOTO_TRUST_CONTRIBUTIONS;
  const pendingMine = item.photos.filter((p) => !isLivePhoto(p) && String(p.uploadedBy) === String(user.id));
  if (!trusted && pendingMine.length >= 5) {
    return json({ message: "You already have photos waiting for review here." }, 429);
  }
  item.photos.push({ url, uploadedBy: user.id, status: trusted ? "approved" : "pending" });
  await place.save();
  const photo = item.photos[item.photos.length - 1];
  return json(
    { photo: { _id: photo._id.toString(), url: photo.url }, pending: !trusted },
    201,
  );
}

export async function deletePhoto(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in first." }, 401);

  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { photoId } = await req.json().catch(() => ({}));
  if (!mongoose.Types.ObjectId.isValid(photoId)) return json({ message: "Invalid photo." }, 400);

  const { place, item } = await findTarget(params);
  const photo = item?.photos.id(photoId);
  if (!photo) return json({ message: "Photo not found." }, 404);

  if (String(photo.uploadedBy) !== String(user.id) && !(await isAdmin(user))) {
    return json({ message: "You can only remove your own photos." }, 403);
  }
  photo.deleteOne();
  await place.save();
  return json({ message: "Photo removed." });
}
