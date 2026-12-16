// app/api/places/route.js
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Place from "@/models/Place";
import { getCurrentUser, unverifiedResponse } from "@/lib/getCurrentUser";
import { parseDiscoveryInput } from "@/lib/places/input";
import { isAllowedImageUrl, optimiseImageUrl } from "@/lib/security/images";
import { makeApproxLocation } from "@/lib/places/visibility";

/* GET /api/places -> all approved places (public) */
export async function GET() {
  await connectDB();
  const places = await Place.find({ status: "approved" }).select(
    "name slug image description",
  );
  return Response.json(places);
}

/* POST /api/places -> submit a new subplace for approval (must be logged in) */
export async function POST(req) {
  await connectDB();

  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) {
    return Response.json({ message: "Login required" }, { status: 401 });
  }

  const limited = await rateLimit(req, "submission", LIMITS.submission(user.id));
  if (limited) return limited;

  const body = await req.json();
  const { stateSlug, name, image, description } = body;
  if (!stateSlug || !name) {
    return Response.json(
      { message: "Missing required fields" },
      { status: 400 },
    );
  }

  const trimmedName = name.trim();
  const trimmedDescription = description?.trim();

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    return Response.json(
      { message: "Name must be 2–100 characters." },
      { status: 400 },
    );
  }

  if (trimmedDescription && trimmedDescription.length > 1000) {
    return Response.json(
      { message: "Description must be under 1000 characters." },
      { status: 400 },
    );
  }

  if (image && !isAllowedImageUrl(image)) {
    return Response.json({ message: "Please upload the image with the uploader." }, { status: 400 });
  }
  if (typeof stateSlug !== "string" || typeof name !== "string") {
    return Response.json({ message: "Invalid input" }, { status: 400 });
  }

  const discovery = parseDiscoveryInput(body);
  if (!discovery.ok) {
    return Response.json({ message: discovery.message }, { status: 400 });
  }
  const { category, placeCategory, location, placeType } = discovery.value;

  const updated = await Place.findOneAndUpdate(
    { slug: stateSlug, status: "approved" },
    {
      $push: {
        subplaces: {
          name: trimmedName,
          image: image ? optimiseImageUrl(image) : undefined,
          description: trimmedDescription,
          createdBy: user.id,
          status: "pending",
          ...(category && { category }),
          ...(placeCategory && { placeCategory }),
          ...(placeType && { placeType }),
          ...(location && { location, approxLocation: makeApproxLocation(location) }),
        },
      },
    },
    { new: true },
  );

  if (!updated) {
    return Response.json({ message: "State not found" }, { status: 404 });
  }

  return Response.json({ message: "Destination submitted for approval" });
}
