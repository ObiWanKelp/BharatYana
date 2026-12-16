// GET /api/map/points -> every place for the street-level (MapLibre) map.
// Locked rare places only carry their state and a blurred area (`approx`).
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { getViewer } from "@/lib/places/visibility";
import { getMapPoints } from "@/lib/places/mapData";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const limited = await rateLimit(req, "map", LIMITS.publicRead());
  if (limited) return limited;
  await connectDB();
  const viewer = await getViewer();
  const data = await getMapPoints(viewer);
  return Response.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
