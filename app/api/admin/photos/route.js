// PATCH /api/admin/photos  { placeId, subplaceId, attractionId?, photoId, action: "approve" | "reject" }
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireAdmin, getCurrentUser } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Place from "@/models/Place";
import { invalidateMapCache } from "@/lib/places/mapData";

const ok = (v) => typeof v === "string" && mongoose.Types.ObjectId.isValid(v);

export async function PATCH(req) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const user = await getCurrentUser();
  const limited = await rateLimit(req, "admin", LIMITS.admin(user.id));
  if (limited) return limited;

  const b = await req.json().catch(() => ({}));
  if (!ok(b.placeId) || !ok(b.subplaceId) || !ok(b.photoId) || (b.attractionId && !ok(b.attractionId))) {
    return Response.json({ message: "Invalid photo." }, { status: 400 });
  }
  if (!["approve", "reject"].includes(b.action)) {
    return Response.json({ message: "Unknown action." }, { status: 400 });
  }

  await connectDB();
  const place = await Place.findById(b.placeId);
  const sub = place?.subplaces.id(b.subplaceId);
  const item = b.attractionId ? sub?.attractions.id(b.attractionId) : sub;
  const photo = item?.photos.id(b.photoId);
  if (!photo) return Response.json({ message: "Photo not found." }, { status: 404 });

  if (b.action === "approve") photo.status = "approved";
  else photo.deleteOne();
  await place.save();
  invalidateMapCache();
  return Response.json({ message: b.action === "approve" ? "Approved." : "Rejected." });
}
