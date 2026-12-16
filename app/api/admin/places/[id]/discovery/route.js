import { invalidateMapCache } from "@/lib/places/mapData";
// POST /api/admin/places/:id/discovery
// Body: { subplaceId, attractionId?, category?, placeCategory?, placeType?, lat?, lng? }
// Admins set or correct a city's / attraction's category and map location.
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { requireAdmin } from "@/lib/getCurrentUser";
import { parseDiscoveryInput, applyDiscovery } from "@/lib/places/input";

export async function POST(req, { params }) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const { subplaceId, attractionId } = body;

  if (
    !mongoose.Types.ObjectId.isValid(id) ||
    !mongoose.Types.ObjectId.isValid(subplaceId) ||
    (attractionId && !mongoose.Types.ObjectId.isValid(attractionId))
  ) {
    return Response.json({ message: "Invalid ID" }, { status: 400 });
  }

  const parsed = parseDiscoveryInput(body);
  if (!parsed.ok) {
    return Response.json({ message: parsed.message }, { status: 400 });
  }

  await connectDB();
  const place = await Place.findById(id);
  const sub = place?.subplaces.id(subplaceId);
  const item = attractionId ? sub?.attractions.id(attractionId) : sub;
  if (!item) {
    return Response.json({ message: "Not found" }, { status: 404 });
  }

  if (attractionId && parsed.value.placeType === "area") {
    return Response.json({ message: "Places inside an area are always spots." }, { status: 400 });
  }
  if (!attractionId && parsed.value.placeType === "spot" && item.attractions?.some((a) => a.status !== "rejected")) {
    return Response.json(
      { message: "This area already has places in it, so it can't become a spot." },
      { status: 400 },
    );
  }
  applyDiscovery(item, parsed.value);
  await place.save();
  invalidateMapCache();

  return Response.json({
    message: "Saved",
    category: item.category,
    placeCategory: item.placeCategory || null,
    placeType: attractionId ? "spot" : item.placeType,
    location: item.location
      ? { lat: item.location.coordinates[1], lng: item.location.coordinates[0] }
      : null,
  });
}
