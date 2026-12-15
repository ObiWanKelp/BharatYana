// POST /api/reports: flag a tip, photo or comment for admin review.
import { connectDB } from "@/lib/db";
import { getCurrentUser, unverifiedResponse } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { parseReport, createReport } from "@/lib/places/reports";

export async function POST(req) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return Response.json({ message: "Log in to report something." }, { status: 401 });

  const limited = await rateLimit(req, "report", LIMITS.report(user.id));
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const { value, error } = parseReport(body);
  if (error) return Response.json({ message: error }, { status: 400 });

  await connectDB();
  const { status, message } = await createReport(user, value);
  return Response.json({ message }, { status });
}
