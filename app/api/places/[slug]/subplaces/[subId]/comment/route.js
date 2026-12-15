// Threaded discussion: POST { text, parentId? } adds a comment or reply,
// DELETE { commentId } removes one (author or admin).
export { postComment as POST, deleteComment as DELETE } from "@/lib/places/comments";
