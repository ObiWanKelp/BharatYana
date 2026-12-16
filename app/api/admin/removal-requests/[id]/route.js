// PATCH /api/admin/removal-requests/:id  { action: "approve" | "decline" }
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireAdmin, getCurrentUser } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { resolveRemoval } from "@/lib/places/removals";
import { invalidateMapCache } from "@/lib/places/mapData";

export async function PATCH(req, { params }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const user = await getCurrentUser();
  const limited = await rateLimit(req, "admin", LIMITS.admin(user.id));
  if (limited) return limited;

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) return Response.json({ message: "Not found." }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const action = body?.action;
  if (!["approve", "decline"].includes(action)) {
    return Response.json({ message: "Unknown action." }, { status: 400 });
  }

  await connectDB();
  const { status, message } = await resolveRemoval(id, action, user.id);
  if (status === 200 && action === "approve") invalidateMapCache();
  return Response.json({ message }, { status });
}
