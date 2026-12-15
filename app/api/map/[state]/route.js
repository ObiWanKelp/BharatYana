// GET /api/map/:state -> state explorer data (map slug, e.g. "tamil-nadu").
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { getViewer } from "@/lib/places/visibility";
import { getStateExplorer } from "@/lib/places/mapData";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  const limited = await rateLimit(req, "map", LIMITS.publicRead());
  if (limited) return limited;
  const { state } = await params;
  await connectDB();
  const viewer = await getViewer();
  const data = await getStateExplorer(state, viewer);
  if (!data) {
    return Response.json({ message: "State not found" }, { status: 404 });
  }
  return Response.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
