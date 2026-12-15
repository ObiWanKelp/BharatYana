// PATCH /api/admin/reports/:id  { action: "dismiss" | "remove" }
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireAdmin, getCurrentUser } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Report from "@/models/Report";
import { removeReported } from "@/lib/places/reports";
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
  if (!["dismiss", "remove"].includes(action)) {
    return Response.json({ message: "Unknown action." }, { status: 400 });
  }

  await connectDB();
  const report = await Report.findById(id);
  if (!report) return Response.json({ message: "Not found." }, { status: 404 });

  if (action === "dismiss") {
    await Report.updateMany(
      { targetId: report.targetId, status: "open" },
      { status: "dismissed", resolvedBy: user.id, resolvedAt: new Date() },
    );
    return Response.json({ message: "Dismissed." });
  }
  await removeReported(report, user.id);
  invalidateMapCache();
  return Response.json({ message: "Removed." });
}
