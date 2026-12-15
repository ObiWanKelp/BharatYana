// app/api/places/[slug]/subplaces/[subId]/comment/route.js
import { connectDB } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import Place from "@/models/Place";
import { getViewer, canSeeItem } from "@/lib/places/visibility";
import { getCurrentUser } from "@/lib/getCurrentUser";
import mongoose from "mongoose";

export async function POST(req, { params }) {
  await connectDB();

  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { message: "Login required to comment" },
      { status: 401 },
    );
  }

  const limited = await rateLimit(req, "comment", LIMITS.comment(user.id));
  if (limited) return limited;

  const { slug, subId } = await params;

  if (!mongoose.Types.ObjectId.isValid(subId)) {
    return Response.json({ message: "Invalid subplace ID" }, { status: 400 });
  }

  const { text } = await req.json();
  const trimmed = typeof text === "string" ? text.trim() : "";

  if (!trimmed) {
    return Response.json(
      { message: "Comment cannot be empty" },
      { status: 400 },
    );
  }
  if (trimmed.length > 500) {
    return Response.json(
      { message: "Comment must be under 500 characters" },
      { status: 400 },
    );
  }

  const place = await Place.findOne({ slug });
  if (!place) {
    return Response.json({ message: "Place not found" }, { status: 404 });
  }

  const sub = place.subplaces.id(subId);
  if (!sub || sub.status !== "approved") {
    return Response.json({ message: "Subplace not found" }, { status: 404 });
  }

  // Locked rare places behave as if they don\'t exist.
  if (!canSeeItem(sub, await getViewer())) {
    return Response.json({ message: "Subplace not found" }, { status: 404 });
  }

  sub.comments.push({ user: user.id, text: trimmed });
  await place.save();

  // Return the new comment with enough info for optimistic UI
  const newComment = sub.comments[sub.comments.length - 1];

  return Response.json({
    message: "Comment posted",
    comment: {
      _id: newComment._id.toString(),
      text: newComment.text,
      createdAt: newComment.createdAt,
      user: { _id: user.id, name: user.name },
    },
  });
}

export async function DELETE(req, { params }) {
  await connectDB();

  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ message: "Login required" }, { status: 401 });
  }

  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { slug, subId } = await params;
  const { commentId } = await req.json();

  if (
    !mongoose.Types.ObjectId.isValid(subId) ||
    !mongoose.Types.ObjectId.isValid(commentId)
  ) {
    return Response.json({ message: "Invalid ID" }, { status: 400 });
  }

  const place = await Place.findOne({ slug });
  if (!place) {
    return Response.json({ message: "Place not found" }, { status: 404 });
  }

  const sub = place.subplaces.id(subId);
  if (!sub || sub.status !== "approved") {
    return Response.json({ message: "Subplace not found" }, { status: 404 });
  }

  // Locked rare places behave as if they don\'t exist.
  if (!canSeeItem(sub, await getViewer())) {
    return Response.json({ message: "Subplace not found" }, { status: 404 });
  }

  const comment = sub.comments.id(commentId);
  if (!comment) {
    return Response.json({ message: "Comment not found" }, { status: 404 });
  }

  // Only the comment author can delete
  if (String(comment.user) !== String(user.id)) {
    return Response.json({ message: "Not authorised" }, { status: 403 });
  }

  comment.deleteOne();
  await place.save();

  return Response.json({ message: "Comment deleted" });
}
