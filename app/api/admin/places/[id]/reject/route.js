import { invalidateMapCache } from "@/lib/places/mapData";
import { connectDB } from "@/lib/db";
import { requireAdmin } from "@/lib/getCurrentUser";
import Place from "@/models/Place";
import mongoose from "mongoose";

export async function POST(request, { params }) {
  try {
    await connectDB();
    const authError = await requireAdmin();
    if (authError) return authError;

    const { id } = await params;
    const { subplaceId } = await request.json();

    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(subplaceId)
    ) {
      return Response.json({ message: "Invalid ID" }, { status: 400 });
    }

    const place = await Place.findById(id);
    if (!place) {
      return Response.json({ message: "Place not found" }, { status: 404 });
    }

    const subplace = place.subplaces.id(subplaceId);
    if (!subplace) {
      return Response.json({ message: "Subplace not found" }, { status: 404 });
    }

    subplace.status = "rejected";
    await place.save();
  invalidateMapCache();
    return Response.json({ message: "Subplace rejected successfully" });
  } catch (err) {
    return Response.json({ message: "Internal server error" }, { status: 500 });
  }
}
