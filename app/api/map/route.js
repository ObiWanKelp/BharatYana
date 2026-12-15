// GET /api/map -> per-state stats and carousel places for the homepage map.
// Rare places come back as anonymous teasers unless the viewer has unlocked them.
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { getViewer, publicViewer } from "@/lib/places/visibility";
import { getIndiaOverview } from "@/lib/places/mapData";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const limited = await rateLimit(req, "map", LIMITS.publicRead());
  if (limited) return limited;
  await connectDB();
  const viewer = await getViewer();
  const data = await getIndiaOverview(viewer);
  return Response.json(
    { ...data, viewer: publicViewer(viewer) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
