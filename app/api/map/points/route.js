// GET /api/map/points[?bbox=w,s,e,n] -> places for the street-level
// (MapLibre) map, optionally only those inside the given view.
// Locked rare places only carry their state and a blurred area (`approx`).
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { getViewer } from "@/lib/places/visibility";
import { getMapPoints, parseBbox } from "@/lib/places/mapData";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const limited = await rateLimit(req, "map", LIMITS.publicRead());
  if (limited) return limited;
  await connectDB();
  const viewer = await getViewer();
  const bbox = parseBbox(new URL(req.url).searchParams.get("bbox"));
  const data = await getMapPoints(viewer, { bbox });
  return Response.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
