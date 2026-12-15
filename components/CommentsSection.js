"use client";
import Link from "next/link";

import { useState } from "react";
import styles from "./CommentsSection.module.css";
import Icon from "@/components/Icon";
import ReportButton from "@/components/ReportButton";
import UserAvatar from "@/components/UserAvatar";

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);

  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;

  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;

  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;

  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Avatar({ name, size = "md" }) {
  const letter = name?.[0]?.toUpperCase() || "U";

  return (
    <div className={`${styles.avatar} ${styles[`avatar_${size}`]}`}>
      {letter}
    </div>
  );
}

export default function CommentsSection({
  slug,
  subId,
  attractionId,
  initialComments,
  isLoggedIn,
  currentUserId,
  currentUserName,
}) {
  const [comments, setComments] = useState(initialComments);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  const remaining = 500 - text.length;

  const endpoint = attractionId
    ? `/api/places/${slug}/subplaces/${subId}/attractions/${attractionId}/comment`
    : `/api/places/${slug}/subplaces/${subId}/comment`;

  async function handleSubmit(e) {
    e.preventDefault();

    const trimmed = text.trim();

    if (!trimmed || submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: trimmed,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message || "Failed to post comment.");
      } else {
        setComments((prev) => [data.comment, ...prev]);
        setText("");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(commentId) {
    if (deletingId) return;

    setDeletingId(commentId);

    try {
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ commentId }),
      });

      if (res.ok) {
        setComments((prev) =>
          prev.filter((comment) => comment._id !== commentId),
        );
      }
    } catch {
      // Ignore network errors for delete
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <h2 className={styles.heading}>Discussion</h2>

        {comments.length > 0 && (
          <span className={styles.count}>{comments.length}</span>
        )}
      </div>

      {isLoggedIn ? (
        <form onSubmit={handleSubmit} className={styles.form}>
          <Avatar name={currentUserName} size="lg" />

          <div className={styles.inputCol}>
            <textarea
              className={styles.textarea}
              placeholder="Share your experience of this place…"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError("");
              }}
              rows={3}
              maxLength={500}
              disabled={submitting}
            />

            <div className={styles.formFooter}>
              {error && <span className={styles.formError}>{error}</span>}

              <span
                className={`${styles.charCount} ${
                  remaining < 50 ? styles.charWarn : ""
                }`}
              >
                {remaining} left
              </span>

              <button
                type="submit"
                className={styles.submitBtn}
                disabled={submitting || !text.trim()}
              >
                {submitting ? "Posting…" : "Post"}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className={styles.loginPrompt}>
          <span className={styles.loginIcon}><Icon name="comment" size={20} /></span>

          <span>
            <a href="/login" className={styles.loginLink}>
              Log in
            </a>{" "}
            to share your experience
          </span>
        </div>
      )}

      {comments.length > 0 && <div className={styles.divider} />}

      {comments.length === 0 ? (
        <p className={styles.empty}>
          No reviews yet — be the first to share your experience.
        </p>
      ) : (
        <ul className={styles.list}>
          {comments.map((comment) => (
            <li key={comment._id} className={styles.comment}>
              {comment.user._id ? (
                <Link href={`/travellers/${comment.user._id}`} aria-label={`${comment.user.name}'s profile`}>
                  <UserAvatar user={comment.user} size={36} />
                </Link>
              ) : (
                <UserAvatar user={comment.user} size={36} />
              )}

              <div className={styles.commentBody}>
                <div className={styles.commentMeta}>
                  <span className={styles.commentAuthor}>
                    {comment.user._id ? (
                      <Link href={`/travellers/${comment.user._id}`} style={{ color: "inherit" }}>
                        {comment.user.name}
                      </Link>
                    ) : (
                      comment.user.name
                    )}
                  </span>

                  <span className={styles.commentTime}>
                    {timeAgo(comment.createdAt)}
                  </span>

                  {!(currentUserId && String(comment.user._id) === String(currentUserId)) && (
                    <span style={{ marginLeft: "auto" }}>
                      <ReportButton endpoint={endpoint} targetType="comment" targetId={comment._id} isLoggedIn={isLoggedIn} />
                    </span>
                  )}
                  {currentUserId &&
                    String(comment.user._id) === String(currentUserId) && (
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        onClick={() => handleDelete(comment._id)}
                        disabled={deletingId === comment._id}
                      >
                        {deletingId === comment._id ? "Deleting…" : "Delete"}
                      </button>
                    )}
                </div>

                <p className={styles.commentText}>{comment.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
