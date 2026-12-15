// app/api/places/[slug]/subplaces/[subId]/attractions/[attractionId]/comment/route.js

import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Place from "@/models/Place";
import { getViewer, canSeeItem } from "@/lib/places/visibility";
import { getCurrentUser } from "@/lib/getCurrentUser";

export async function POST(request, { params }) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { message: "You must be logged in to comment." },
      { status: 401 },
    );
  }

  const limited = await rateLimit(request, "comment", LIMITS.comment(user.id));
  if (limited) return limited;

  const { slug, subId, attractionId } = await params;

  const body = await request.json().catch(() => ({}));
  const text = (typeof body.text === "string" ? body.text : "").trim();

  if (!text) {
    return NextResponse.json(
      { message: "Comment text is required." },
      { status: 400 },
    );
  }

  if (text.length > 500) {
    return NextResponse.json(
      { message: "Comments cannot exceed 500 characters." },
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

  attraction.comments.unshift({
    user: user.id,
    text,
  });

  await place.save();

  const created = attraction.comments[0];

  return NextResponse.json(
    {
      comment: {
        _id: created._id.toString(),
        text: created.text,
        createdAt: created.createdAt,
        user: {
          _id: user.id,
          name: user.name || "User",
        },
      },
    },
    { status: 201 },
  );
}

export async function DELETE(request, { params }) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { message: "You must be logged in." },
      { status: 401 },
    );
  }

  const limited = await rateLimit(request, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { slug, subId, attractionId } = await params;

  const body = await request.json().catch(() => ({}));
  const { commentId } = body;

  if (!commentId) {
    return NextResponse.json(
      { message: "commentId is required." },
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

  const comment = attraction.comments.id(commentId);

  if (!comment) {
    return NextResponse.json(
      { message: "Comment not found." },
      { status: 404 },
    );
  }

  if (String(comment.user) !== String(user.id) && user.role !== "admin") {
    return NextResponse.json(
      { message: "Not authorized to delete this comment." },
      { status: 403 },
    );
  }

  comment.deleteOne();

  await place.save();

  return NextResponse.json({
    message: "Comment deleted.",
  });
}
