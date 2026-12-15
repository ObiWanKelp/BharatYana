// app/api/places/[slug]/route.js
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { getViewer, serializeItem } from "@/lib/places/visibility";

/* GET /api/places/:slug -> single state with its approved cities.
   Cities go through serializeItem, so locked rare places are teasers and no
   per-user rating/visit/favourite arrays are exposed. */
export async function GET(req, { params }) {
  const { slug } = await params;
  await connectDB();

  const place = await Place.findOne({ slug, status: "approved" }).lean();
  if (!place) {
    return Response.json({ message: "Place not found" }, { status: 404 });
  }

  const viewer = await getViewer();

  return Response.json({
    _id: place._id.toString(),
    name: place.name,
    slug: place.slug,
    image: place.image || null,
    description: place.description || null,
    subplaces: (place.subplaces || [])
      .filter((s) => s.status === "approved")
      .map((s) => serializeItem(s, { place, viewer, kind: "city" })),
  });
}
