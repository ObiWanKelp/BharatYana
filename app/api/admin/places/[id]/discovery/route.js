import { invalidateMapCache } from "@/lib/places/mapData";
// POST /api/admin/places/:id/discovery
// Body: { subplaceId, attractionId?, category?, lat?, lng? }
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

  applyDiscovery(item, parsed.value);
  await place.save();
  invalidateMapCache();

  return Response.json({
    message: "Saved",
    category: item.category,
    location: item.location
      ? { lat: item.location.coordinates[1], lng: item.location.coordinates[0] }
      : null,
  });
}
