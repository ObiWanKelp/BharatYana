// app/api/places/[slug]/subplaces/[subId]/attractions/route.js

import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { getViewer, canSeeItem } from "@/lib/places/visibility";
import { parseDiscoveryInput, applyDiscovery } from "@/lib/places/input";
import { getCurrentUser } from "@/lib/getCurrentUser";

export async function POST(request, { params }) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { message: "You must be logged in to do that." },
      { status: 401 },
    );
  }

  const { slug, subId } = await params;

  const body = await request.json().catch(() => ({}));

  const name = body.name?.trim();
  const description = body.description?.trim() || "";
  const image = body.image?.trim() || "";

  if (!name || name.length < 2 || name.length > 100) {
    return NextResponse.json(
      {
        message: "Name must be between 2 and 100 characters.",
      },
      { status: 400 },
    );
  }

  if (description.length > 1000) {
    return NextResponse.json(
      {
        message: "Description must be 1000 characters or fewer.",
      },
      { status: 400 },
    );
  }

  const discovery = parseDiscoveryInput(body);
  if (!discovery.ok) {
    return NextResponse.json({ message: discovery.message }, { status: 400 });
  }

  await connectDB();

  const place = await Place.findOne({
    slug,
    status: "approved",
  });

  if (!place) {
    return NextResponse.json({ message: "State not found." }, { status: 404 });
  }

  const subplace = place.subplaces.id(subId);

  if (!subplace || subplace.status !== "approved") {
    return NextResponse.json(
      { message: "City/area not found." },
      { status: 404 },
    );
  }

  if (!canSeeItem(subplace, await getViewer())) {
    return NextResponse.json({ message: "City/area not found." }, { status: 404 });
  }

  subplace.attractions.push({
    name,
    description,
    image: image || undefined,
    createdBy: user.id,
    status: "pending",
  });

  const attraction = subplace.attractions[subplace.attractions.length - 1];
  applyDiscovery(attraction, discovery.value);

  await place.save();

  return NextResponse.json(
    {
      message: "Place to visit submitted for approval ⏳",
      attraction: {
        _id: attraction._id.toString(),
        name: attraction.name,
        description: attraction.description,
        image: attraction.image,
        status: attraction.status,
      },
    },
    { status: 201 },
  );
}
