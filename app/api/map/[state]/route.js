// GET /api/map/:state -> state explorer data (map slug, e.g. "tamil-nadu").
import { connectDB } from "@/lib/db";
import { getViewer } from "@/lib/places/visibility";
import { getStateExplorer } from "@/lib/places/mapData";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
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
