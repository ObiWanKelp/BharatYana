// app/api/places/[slug]/subplaces/[subId]/rate/route.js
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
    return Response.json(
      { message: "Login required to rate" },
      { status: 401 },
    );
  }

  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { stars } = await req.json();
  const numStars = Number(stars);
  if (!numStars || numStars < 1 || numStars > 5) {
    return Response.json({ message: "Stars must be 1-5" }, { status: 400 });
  }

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

  const existing = sub.ratings.find((r) => String(r.user) === String(user.id));
  if (existing) {
    existing.stars = numStars;
  } else {
    sub.ratings.push({ user: user.id, stars: numStars });
  }

  place.recomputeSubplaceRating(sub);

  await place.save();

  return Response.json({
    message: "Rating saved",
    avgRating: sub.avgRating,
    totalRatings: sub.totalRatings,
  });
}
