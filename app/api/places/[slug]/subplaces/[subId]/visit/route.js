// app/api/places/[slug]/subplaces/[subId]/visit/route.js
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Place from "@/models/Place";
import { getViewer, canSeeItem } from "@/lib/places/visibility";
import { getCurrentUser, unverifiedResponse } from "@/lib/getCurrentUser";
import mongoose from "mongoose";

export async function POST(req, { params }) {
  await connectDB();

  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) {
    return Response.json({ message: "Login required" }, { status: 401 });
  }

  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { slug, subId } = await params;

  if (!mongoose.Types.ObjectId.isValid(subId)) {
    return Response.json({ message: "Invalid subplace ID" }, { status: 400 });
  }

  const place = await Place.findOne({ slug });
  if (!place) {
    return Response.json({ message: "Place not found" }, { status: 404 });
  }

  const sub = place.subplaces.id(subId);
  if (!sub || sub.status !== "approved") {
    return Response.json({ message: "Subplace not found" }, { status: 404 });
  }

  // Locked rare places behave as if they don\'t exist.
  if (!canSeeItem(sub, await getViewer())) {
    return Response.json({ message: "Subplace not found" }, { status: 404 });
  }

  const existingIdx = sub.visits.findIndex(
    (v) => String(v.user) === String(user.id),
  );

  let visited;
  if (existingIdx !== -1) {
    // Toggle off
    sub.visits.splice(existingIdx, 1);
    visited = false;
  } else {
    // Toggle on
    sub.visits.push({ user: user.id });
    visited = true;
  }

  await place.save();

  return Response.json({
    visited,
    totalVisits: sub.visits.length,
  });
}
