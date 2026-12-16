// POST /api/removal-requests: ask for something you posted to be taken down.
// Body: { targetType: "subplace" | "attraction" | "photo", slug, subId,
//         attractionId?, photoId?, reason? }
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { parseRemoval, createRemoval } from "@/lib/places/removals";

export async function POST(req) {
  const user = await getCurrentUser();
  // Unverified accounts can still ask: they may want a post gone precisely
  // because the account isn't theirs to keep.
  if (!user) return Response.json({ message: "Log in to manage your posts." }, { status: 401 });

  const limited = await rateLimit(req, "removal", LIMITS.report(user.id));
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const { value, error } = parseRemoval(body);
  if (error) return Response.json({ message: error }, { status: 400 });

  await connectDB();
  const { status, message } = await createRemoval(user, value);
  return Response.json({ message }, { status });
}
