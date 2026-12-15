// GET /api/nearby?lat=..&lng=..  Places near the visitor's location.
// The location is only used for this lookup and is never stored.
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { getViewer } from "@/lib/places/visibility";
import { getNearby } from "@/lib/places/mapData";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const limited = await rateLimit(req, "publicRead", LIMITS.publicRead());
  if (limited) return limited;

  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return Response.json({ message: "Invalid location." }, { status: 400 });
  }
  // India and a margin around it; elsewhere there is nothing to show.
  if (lat < 4 || lat > 40 || lng < 65 || lng > 100) {
    return Response.json({ radiusKm: 0, total: 0, counts: {}, items: [], outside: true }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  await connectDB();
  const viewer = await getViewer();
  const data = await getNearby(viewer, { lat, lng }, { radiusKm: 30, wideKm: 150, limit: 12 });
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
