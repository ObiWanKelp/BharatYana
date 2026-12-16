// app/api/places/[slug]/subplaces/[subId]/attractions/route.js

import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Place from "@/models/Place";
import { getViewer, canSeeItem } from "@/lib/places/visibility";
import { parseDiscoveryInput, applyDiscovery } from "@/lib/places/input";

const AREA_RADIUS_KM = 50;
// [lng, lat] pairs → great-circle distance in km.
function distanceKm([lng1, lat1], [lng2, lat2]) {
  const r = (d) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
import { isAllowedImageUrl, optimiseImageUrl } from "@/lib/security/images";
import { getCurrentUser, unverifiedResponse } from "@/lib/getCurrentUser";

export async function POST(request, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();

  if (!user) {
    return NextResponse.json(
      { message: "You must be logged in to do that." },
      { status: 401 },
    );
  }

  const limited = await rateLimit(request, "submission", LIMITS.submission(user.id));
  if (limited) return limited;

  const { slug, subId } = await params;

  const body = await request.json().catch(() => ({}));

  const name = (typeof body.name === "string" ? body.name : "").trim();
  const description = (typeof body.description === "string" ? body.description : "").trim() || "";
  const image = (typeof body.image === "string" ? body.image : "").trim() || "";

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

  if (image && !isAllowedImageUrl(image)) {
    return NextResponse.json({ message: "Please upload the image with the uploader." }, { status: 400 });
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

  if (subplace.placeType === "spot") {
    return NextResponse.json(
      { message: "This is a single spot, so places can't be added inside it. Share a tip instead." },
      { status: 400 },
    );
  }

  if (!canSeeItem(subplace, await getViewer())) {
    return NextResponse.json({ message: "City/area not found." }, { status: 404 });
  }

  // A place pinned far from the area can't be "inside" it (e.g. a Pune cafe
  // inside Worli). Same limit as the recommend form.
  const pinned = discovery.value.location?.coordinates;
  const areaAt = subplace.location?.coordinates;
  if (pinned?.length === 2 && areaAt?.length === 2) {
    const d = distanceKm(pinned, areaAt);
    if (d > AREA_RADIUS_KM) {
      return NextResponse.json(
        { message: `Your pin is ${Math.round(d)} km from ${subplace.name}. Add it on its own in the state instead.` },
        { status: 400 },
      );
    }
  }

  subplace.attractions.push({
    name,
    description,
    image: image ? optimiseImageUrl(image) : undefined,
    createdBy: user.id,
    status: "pending",
  });

  const attraction = subplace.attractions[subplace.attractions.length - 1];
  applyDiscovery(attraction, discovery.value);

  await place.save();

  return NextResponse.json(
    {
      message: "Place to visit submitted for approval",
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
