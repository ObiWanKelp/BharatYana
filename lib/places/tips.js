// lib/places/tips.js
// "Share a tip" for spots (single places like a cafe or a beach). Areas take
// new places instead, so tips are only accepted on spots.
import mongoose from "mongoose";
import { getCurrentUser, unverifiedResponse, isAdmin } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { isAllowedImageUrl, optimiseImageUrl } from "@/lib/security/images";
import { parseDiscoveryInput } from "@/lib/places/input";
import { findTarget } from "@/lib/places/photos";
import { invalidateMapCache } from "@/lib/places/mapData";

const MAX_TIPS = 200;
const json = (body, status = 200) => Response.json(body, { status });

export async function addTip(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in to share a tip." }, 401);

  const limited = await rateLimit(req, "comment", LIMITS.comment(user.id));
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 3 || text.length > 500) {
    return json({ message: "Tips should be 3 to 500 characters." }, 400);
  }
  if (body.photo && !isAllowedImageUrl(body.photo)) {
    return json({ message: "Please upload the photo with the uploader." }, 400);
  }
  const loc = parseDiscoveryInput({ lat: body.lat, lng: body.lng });
  if (!loc.ok) return json({ message: loc.message }, 400);

  const { place, item, isSpot } = await findTarget(params);
  if (!item) return json({ message: "Place not found." }, 404);
  if (!isSpot) {
    return json({ message: "This is an area. Suggest a place in it instead of a tip." }, 400);
  }
  if ((item.tips?.length || 0) >= MAX_TIPS) {
    return json({ message: "This place has reached its tip limit." }, 400);
  }

  item.tips.push({
    user: user.id,
    text,
    ...(body.photo && { photo: optimiseImageUrl(body.photo) }),
    ...(loc.value.location && { location: loc.value.location }),
  });
  await place.save();
  invalidateMapCache();

  const tip = item.tips[item.tips.length - 1];
  return json(
    {
      tip: {
        _id: tip._id.toString(),
        text: tip.text,
        photo: tip.photo || null,
        location: tip.location
          ? { lat: tip.location.coordinates[1], lng: tip.location.coordinates[0] }
          : null,
        createdAt: tip.createdAt,
        user: { _id: user.id, name: user.name || "Traveller" },
      },
    },
    201,
  );
}

export async function deleteTip(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in first." }, 401);

  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { tipId } = await req.json().catch(() => ({}));
  if (!mongoose.Types.ObjectId.isValid(tipId)) return json({ message: "Invalid tip." }, 400);

  const { place, item } = await findTarget(params);
  const tip = item?.tips.id(tipId);
  if (!tip) return json({ message: "Tip not found." }, 404);
  if (String(tip.user) !== String(user.id) && !(await isAdmin(user))) {
    return json({ message: "You can only remove your own tips." }, 403);
  }
  tip.deleteOne();
  await place.save();
  invalidateMapCache();
  return json({ message: "Tip removed." });
}
