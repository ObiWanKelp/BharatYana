import { invalidateMapCache } from "@/lib/places/mapData";
import mongoose from "mongoose";
// app/api/admin/places/[id]/approve-attraction/route.js

import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { requireAdmin } from "@/lib/getCurrentUser";

export async function POST(request, { params }) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { id } = await params;

  const body = await request.json().catch(() => ({}));
  const { subplaceId, attractionId } = body;

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(subplaceId) ||
    !mongoose.Types.ObjectId.isValid(attractionId)
  ) {
    return NextResponse.json(
      {
        message: "subplaceId and attractionId are required.",
      },
      { status: 400 },
    );
  }

  await connectDB();

  const place = await Place.findById(id);

  if (!place) {
    return NextResponse.json({ message: "Place not found." }, { status: 404 });
  }

  const subplace = place.subplaces.id(subplaceId);

  if (!subplace) {
    return NextResponse.json(
      { message: "Subplace not found." },
      { status: 404 },
    );
  }

  const attraction = subplace.attractions.id(attractionId);

  if (!attraction) {
    return NextResponse.json(
      { message: "Attraction not found." },
      { status: 404 },
    );
  }

  if (attraction.status === "approved") {
    return NextResponse.json({
      message: "Attraction is already approved.",
    });
  }

  attraction.status = "approved";

  await place.save();
  invalidateMapCache();

  return NextResponse.json({
    message: "Attraction approved.",
  });
}
