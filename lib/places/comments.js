// lib/places/comments.js
// Threaded discussions on cities, spots and attractions: comments, replies
// (any depth, stored flat with a `parent`), likes and deletion.
import mongoose from "mongoose";
import { getCurrentUser, unverifiedResponse, isAdmin } from "@/lib/getCurrentUser";
import { rateLimit, LIMITS } from "@/lib/security/rateLimit";
import { findTarget } from "@/lib/places/photos";

const MAX_COMMENTS = 2000;
const MAX_LEN = 1000;
const json = (body, status = 200) => Response.json(body, { status });

/** Shape sent to the browser. Deleted comments keep only their place in the tree. */
export function serializeComment(c, viewerId) {
  const likes = c.likes || [];
  const base = {
    _id: c._id.toString(),
    parent: c.parent ? c.parent.toString() : null,
    createdAt: c.createdAt,
    likes: likes.length,
    likedByMe: viewerId ? likes.some((u) => String(u) === String(viewerId)) : false,
  };
  if (c.deleted) return { ...base, deleted: true, text: "", user: null };
  return {
    ...base,
    text: c.text,
    user: {
      _id: c.user?._id?.toString() || c.user?.toString(),
      name: c.user?.name || "Traveller",
      picture: c.user?.picture || null,
    },
  };
}

/** Removes a comment, or blanks it when it has replies so the thread stays readable. */
export function removeComment(list, comment) {
  const hasReplies = list.some((c) => c.parent && String(c.parent) === String(comment._id));
  if (hasReplies) {
    comment.deleted = true;
    comment.text = "[deleted]";
    comment.likes = undefined;
  } else {
    const parentId = comment.parent;
    comment.deleteOne();
    // Clean up a deleted parent that no longer has any replies.
    if (parentId) {
      const parent = list.id(parentId);
      if (parent?.deleted && !list.some((c) => c.parent && String(c.parent) === String(parent._id))) {
        parent.deleteOne();
      }
    }
  }
}

export async function postComment(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in to join the discussion." }, 401);
  const limited = await rateLimit(req, "comment", LIMITS.comment(user.id));
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return json({ message: "Comment cannot be empty." }, 400);
  if (text.length > MAX_LEN) return json({ message: `Keep it under ${MAX_LEN} characters.` }, 400);
  const parentId = body?.parentId;
  if (parentId != null && !mongoose.Types.ObjectId.isValid(parentId)) {
    return json({ message: "Invalid reply." }, 400);
  }

  const { place, item } = await findTarget(params);
  if (!item) return json({ message: "Place not found." }, 404);
  if (item.comments.length >= MAX_COMMENTS) return json({ message: "This discussion is full." }, 400);
  if (parentId) {
    const parent = item.comments.id(parentId);
    if (!parent || parent.deleted) return json({ message: "That comment is no longer there." }, 404);
  }

  item.comments.push({ user: user.id, text, ...(parentId && { parent: parentId }) });
  await place.save();
  const c = item.comments[item.comments.length - 1];
  return json(
    {
      message: "Comment posted",
      comment: serializeComment({ ...c.toObject(), user: { _id: user.id, name: user.name } }, user.id),
    },
    201,
  );
}

export async function deleteComment(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in first." }, 401);
  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { commentId } = await req.json().catch(() => ({}));
  if (!mongoose.Types.ObjectId.isValid(commentId)) return json({ message: "Invalid comment." }, 400);

  const { place, item } = await findTarget(params);
  const comment = item?.comments.id(commentId);
  if (!comment || comment.deleted) return json({ message: "Comment not found." }, 404);
  if (String(comment.user) !== String(user.id) && !(await isAdmin(user))) {
    return json({ message: "You can only delete your own comments." }, 403);
  }
  removeComment(item.comments, comment);
  await place.save();
  return json({ message: "Comment deleted", deleted: Boolean(comment.deleted) });
}

/** PATCH { commentId, text }: the author edits their comment. */
export async function editComment(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in first." }, 401);
  const limited = await rateLimit(req, "comment", LIMITS.comment(user.id));
  if (limited) return limited;

  const body = await req.json().catch(() => ({}));
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return json({ message: "Comment cannot be empty." }, 400);
  if (text.length > MAX_LEN) return json({ message: `Keep it under ${MAX_LEN} characters.` }, 400);
  if (!mongoose.Types.ObjectId.isValid(body?.commentId)) return json({ message: "Invalid comment." }, 400);

  const { place, item } = await findTarget(params);
  const comment = item?.comments.id(body.commentId);
  if (!comment || comment.deleted) return json({ message: "Comment not found." }, 404);
  if (String(comment.user) !== String(user.id)) {
    return json({ message: "You can only edit your own comments." }, 403);
  }
  comment.text = text;
  await place.save();
  return json({ message: "Comment updated", text });
}

/** Toggle a like. No dislikes. */
export async function likeComment(req, { params }) {
  const user = await getCurrentUser();
  if (user?.emailVerified === false) return unverifiedResponse();
  if (!user) return json({ message: "Log in to like comments." }, 401);
  const limited = await rateLimit(req, "interaction", LIMITS.interaction(user.id));
  if (limited) return limited;

  const { commentId } = await req.json().catch(() => ({}));
  if (!mongoose.Types.ObjectId.isValid(commentId)) return json({ message: "Invalid comment." }, 400);

  const { place, item } = await findTarget(params);
  const comment = item?.comments.id(commentId);
  if (!comment || comment.deleted) return json({ message: "Comment not found." }, 404);

  const likes = comment.likes || [];
  const i = likes.findIndex((u) => String(u) === String(user.id));
  if (i >= 0) likes.splice(i, 1);
  else likes.push(user.id);
  comment.likes = likes.length ? likes : undefined;
  await place.save();
  return json({ likes: likes.length, likedByMe: i < 0 });
}
