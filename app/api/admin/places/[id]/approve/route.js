import { invalidateMapCache } from "@/lib/places/mapData";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { requireAdmin } from "@/lib/getCurrentUser";

export async function POST(req, { params }) {
  const authError = await requireAdmin();

  if (authError) return authError;

  const { id } = await params;
  const { subplaceId } = await req.json();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return Response.json({ message: "Invalid place ID." }, { status: 400 });
  }

  if (!mongoose.Types.ObjectId.isValid(subplaceId)) {
    return Response.json({ message: "Invalid subplace ID." }, { status: 400 });
  }

  await connectDB();

  const place = await Place.findById(id);
  if (!place) {
    return Response.json({ message: "Place not found" }, { status: 404 });
  }

  const subplace = place.subplaces.id(subplaceId);
  if (!subplace) {
    return Response.json({ message: "Subplace not found" }, { status: 404 });
  }

  subplace.status = "approved";
  await place.save();
  invalidateMapCache();

  return Response.json({ message: "Subplace approved" });
}
