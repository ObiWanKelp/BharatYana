// Threaded discussion: POST { text, parentId? } adds a comment or reply,
// DELETE { commentId } removes one (author or admin).
export { postComment as POST, deleteComment as DELETE, editComment as PATCH } from "@/lib/places/comments";
