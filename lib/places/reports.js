// lib/places/reports.js
// Reporting tips, photos and comments, and the admin actions on reports.
import mongoose from "mongoose";
import Report, { REPORT_TARGETS, REPORT_REASONS } from "@/models/Report";
import { findTarget } from "@/lib/places/photos";

const FIELD = { tip: "tips", photo: "photos", comment: "comments" };
const authorOf = (doc, type) => (type === "photo" ? doc.uploadedBy : doc.user);

export function parseReport(body) {
  const b = body && typeof body === "object" ? body : {};
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  const slug = str(b.slug);
  const subId = str(b.subId);
  const attractionId = str(b.attractionId) || undefined;
  const targetType = str(b.targetType);
  const targetId = str(b.targetId);
  const reason = str(b.reason);
  const note = str(b.note).slice(0, 300);
  if (!REPORT_TARGETS.includes(targetType)) return { error: "You can report tips, photos, comments and profile pictures." };
  if (targetType !== "avatar" && (!slug || slug.length > 120)) return { error: "Unknown place." };
  if (!mongoose.Types.ObjectId.isValid(targetId)) return { error: "Unknown item." };
  if (!REPORT_REASONS.includes(reason)) return { error: "Pick a reason." };
  return { value: { slug, subId, attractionId, targetType, targetId, reason, note } };
}

/** Creates a report. Returns { status, message }. */
export async function createReport(user, v) {
  if (v.targetType === "avatar") return createAvatarReport(user, v);
  const { place, item } = await findTarget(Promise.resolve({ slug: v.slug, subId: v.subId, attractionId: v.attractionId }));
  if (!item) return { status: 404, message: "Place not found." };
  const doc = item[FIELD[v.targetType]]?.id(v.targetId);
  if (!doc || doc.deleted) return { status: 404, message: "That item is no longer there." };
  if (String(authorOf(doc, v.targetType)) === String(user.id)) {
    return { status: 400, message: "You can delete your own post instead." };
  }
  try {
    await Report.create({
      reporter: user.id,
      targetType: v.targetType,
      targetId: doc._id,
      place: place._id,
      subplace: v.subId,
      attraction: v.attractionId,
      reason: v.reason,
      note: v.note || undefined,
      snapshot: {
        text: (doc.text || "").slice(0, 600) || undefined,
        url: doc.url || doc.photo || undefined,
        author: authorOf(doc, v.targetType),
      },
    });
  } catch (e) {
    if (e?.code === 11000) return { status: 200, message: "You've already reported this. Thanks." };
    throw e;
  }
  return { status: 201, message: "Thanks. An admin will take a look." };
}

async function createAvatarReport(user, v) {
  const User = (await import("@/models/User")).default;
  const target = await User.findById(v.targetId).select("picture").lean();
  if (!target?.picture) return { status: 404, message: "That picture is no longer there." };
  if (String(target._id) === String(user.id)) {
    return { status: 400, message: "You can change your own picture in your account." };
  }
  try {
    await Report.create({
      reporter: user.id,
      targetType: "avatar",
      targetId: target._id,
      reason: v.reason,
      note: v.note || undefined,
      snapshot: { url: target.picture, author: target._id },
    });
  } catch (e) {
    if (e?.code === 11000) return { status: 200, message: "You've already reported this. Thanks." };
    throw e;
  }
  return { status: 201, message: "Thanks. An admin will take a look." };
}

/** Admin: remove the reported content (and close every report on it). */
export async function removeReported(report, adminId) {
  if (report.targetType === "avatar") {
    const User = (await import("@/models/User")).default;
    await User.updateOne(
      { _id: report.targetId },
      { $set: { picture: null, pictureRemoved: true }, $unset: { pictureSource: 1 } },
    );
    await Report.updateMany(
      { targetId: report.targetId, targetType: "avatar", status: "open" },
      { status: "removed", resolvedBy: adminId, resolvedAt: new Date() },
    );
    return true;
  }
  const Place = (await import("@/models/Place")).default;
  const place = await Place.findById(report.place);
  const sub = place?.subplaces.id(report.subplace);
  const item = report.attraction ? sub?.attractions.id(report.attraction) : sub;
  const list = item?.[FIELD[report.targetType]];
  const doc = list?.id(report.targetId);
  if (doc) {
    if (report.targetType === "comment") {
      const { removeComment } = await import("@/lib/places/comments");
      removeComment(list, doc);
    } else {
      doc.deleteOne();
    }
    await place.save();
  }
  await Report.updateMany(
    { targetId: report.targetId, status: "open" },
    { status: "removed", resolvedBy: adminId, resolvedAt: new Date() },
  );
  return Boolean(doc);
}
