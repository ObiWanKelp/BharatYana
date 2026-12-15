// POST /api/account/picture { url }  set your profile picture (Cloudinary upload)
// DELETE /api/account/picture        remove it
import { connectDB } from "@/lib/db";
import { getCurrentUser, unverifiedResponse } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { isAllowedImageUrl, avatarImageUrl } from "@/lib/security/images";
import User from "@/models/User";
import { invalidateMapCache } from "@/lib/places/mapData";

export async function POST(req) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return Response.json({ message: "Log in first." }, { status: 401 });
  const limited = await rateLimit(req, "photo", LIMITS.photo(user.id));
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  if (!isAllowedImageUrl(body?.url)) {
    return Response.json({ message: "Please upload the picture with the uploader." }, { status: 400 });
  }
  await connectDB();
  const picture = avatarImageUrl(body.url);
  await User.updateOne(
    { _id: user.id },
    { $set: { picture, pictureSource: "upload" }, $unset: { pictureRemoved: 1 } },
  );
  invalidateMapCache();
  return Response.json({ picture });
}

export async function DELETE(req) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return Response.json({ message: "Log in first." }, { status: 401 });
  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;
  await connectDB();
  // Marked as removed so Google sign-in doesn't put the old one back.
  await User.updateOne({ _id: user.id }, { $set: { picture: null, pictureRemoved: true }, $unset: { pictureSource: 1 } });
  invalidateMapCache();
  return Response.json({ picture: null });
}
