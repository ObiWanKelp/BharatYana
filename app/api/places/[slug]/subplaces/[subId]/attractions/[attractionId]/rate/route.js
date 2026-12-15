// app/api/places/[slug]/subplaces/[subId]/attractions/[attractionId]/rate/route.js

import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Place from "@/models/Place";
import { getViewer, canSeeItem } from "@/lib/places/visibility";
import { getCurrentUser, unverifiedResponse } from "@/lib/getCurrentUser";

export async function POST(request, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();

  if (!user) {
    return NextResponse.json(
      { message: "You must be logged in to rate." },
      { status: 401 },
    );
  }

  const limited = await rateLimit(request, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { slug, subId, attractionId } = await params;

  const body = await request.json().catch(() => ({}));
  const stars = Number(body.stars);

  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return NextResponse.json(
      { message: "Stars must be an integer between 1 and 5." },
      { status: 400 },
    );
  }

  await connectDB();

  const place = await Place.findOne({
    slug,
    status: "approved",
  });

  if (!place) {
    return NextResponse.json({ message: "Place not found." }, { status: 404 });
  }

  const subplace = place.subplaces.id(subId);

  if (!subplace || subplace.status !== "approved") {
    return NextResponse.json(
      { message: "Subplace not found." },
      { status: 404 },
    );
  }

  const attraction = subplace.attractions.id(attractionId);

  if (!attraction || attraction.status !== "approved") {
    return NextResponse.json(
      { message: "Attraction not found." },
      { status: 404 },
    );
  }

  // Locked rare places behave as if they don\'t exist.
  {
    const viewer = await getViewer();
    if (!canSeeItem(subplace, viewer) || !canSeeItem(attraction, viewer)) {
      return NextResponse.json({ message: "Attraction not found." }, { status: 404 });
    }
  }

  const existing = attraction.ratings.find(
    (rating) => String(rating.user) === String(user.id),
  );

  if (existing) {
    existing.stars = stars;
  } else {
    attraction.ratings.push({
      user: user.id,
      stars,
    });
  }

  place.recomputeAttractionRating(attraction);

  await place.save();

  return NextResponse.json({
    avgRating: attraction.avgRating,
    totalRatings: attraction.totalRatings,
    userRating: stars,
  });
}
