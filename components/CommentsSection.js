"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import styles from "./CommentsSection.module.css";
import Icon from "@/components/Icon";
import ReportButton from "@/components/ReportButton";
import UserAvatar from "@/components/UserAvatar";

const MAX_LEN = 1000;
const MAX_INDENT = 5; // deeper replies line up at this level

function timeAgo(dateStr) {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Reply / comment box. */
function Composer({ onSubmit, placeholder, autoFocus, onCancel, submitLabel = "Post", initial = "", keepText = false }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remaining = MAX_LEN - text.length;

  async function submit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError("");
    const err = await onSubmit(trimmed);
    setBusy(false);
    if (err) setError(err);
    else if (!keepText) setText("");
  }

  return (
    <form onSubmit={submit} className={styles.inputCol}>
      <textarea
        className={styles.textarea}
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError("");
        }}
        rows={onCancel ? 2 : 3}
        maxLength={MAX_LEN}
        disabled={busy}
        autoFocus={autoFocus}
      />
      <div className={styles.formFooter}>
        {error && <span className={styles.formError}>{error}</span>}
        {remaining < 150 && (
          <span className={`${styles.charCount} ${remaining < 50 ? styles.charWarn : ""}`}>{remaining} left</span>
        )}
        {onCancel && (
          <button type="button" className={styles.cancelBtn} onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className={styles.submitBtn} disabled={busy || !text.trim()}>
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

/**
 * Reddit-style threaded discussion: comments and nested replies, likes (no
 * dislikes), collapse, delete your own, report others.
 */
export default function CommentsSection({ slug, subId, attractionId, initialComments, isLoggedIn, currentUserId, isAdmin = false }) {
  const [editing, setEditing] = useState(null);
  const [comments, setComments] = useState(initialComments || []);
  const [sort, setSort] = useState("top");
  const [replyTo, setReplyTo] = useState(null);
  const [collapsed, setCollapsed] = useState(() => new Set());

  const endpoint = attractionId
    ? `/api/places/${slug}/subplaces/${subId}/attractions/${attractionId}/comment`
    : `/api/places/${slug}/subplaces/${subId}/comment`;

  const { roots, children } = useMemo(() => {
    const byParent = new Map();
    const ids = new Set(comments.map((c) => c._id));
    for (const c of comments) {
      const key = c.parent && ids.has(c.parent) ? c.parent : null;
      if (!byParent.has(key)) byParent.set(key, []);
      byParent.get(key).push(c);
    }
    const top = (a, b) => b.likes - a.likes || new Date(b.createdAt) - new Date(a.createdAt);
    const newest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
    const replies = (a, b) => b.likes - a.likes || new Date(a.createdAt) - new Date(b.createdAt);
    for (const [k, list] of byParent) list.sort(k === null ? (sort === "top" ? top : newest) : replies);
    return { roots: byParent.get(null) || [], children: byParent };
  }, [comments, sort]);

  const visibleCount = comments.filter((c) => !c.deleted).length;

  async function post(text, parentId) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, ...(parentId && { parentId }) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return data.message || "Couldn't post that.";
      setComments((prev) => [...prev, data.comment]);
      setReplyTo(null);
      return null;
    } catch {
      return "Network error. Please try again.";
    }
  }

  async function edit(id, text) {
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentId: id, text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return data.message || "Couldn't save that.";
      setComments((prev) => prev.map((c) => (c._id === id ? { ...c, text: data.text } : c)));
      setEditing(null);
      return null;
    } catch {
      return "Network error. Please try again.";
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this comment?")) return;
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId: id }),
    }).catch(() => null);
    if (!res?.ok) return;
    const data = await res.json().catch(() => ({}));
    setComments((prev) => {
      if (data.deleted) return prev.map((c) => (c._id === id ? { ...c, deleted: true, text: "", user: null, likes: 0 } : c));
      const gone = prev.find((c) => c._id === id);
      let next = prev.filter((c) => c._id !== id);
      // Drop a deleted parent that has no replies left.
      const parent = gone?.parent && next.find((c) => c._id === gone.parent);
      if (parent?.deleted && !next.some((c) => c.parent === parent._id)) next = next.filter((c) => c._id !== parent._id);
      return next;
    });
  }

  async function like(c) {
    if (!isLoggedIn) {
      window.location.href = "/login";
      return;
    }
    // Optimistic toggle, then settle with the server's count.
    const flip = (x, on) => ({ ...x, likedByMe: on, likes: x.likes + (on ? 1 : -1) });
    setComments((prev) => prev.map((x) => (x._id === c._id ? flip(x, !c.likedByMe) : x)));
    const res = await fetch(`${endpoint}/like`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId: c._id }),
    }).catch(() => null);
    const data = res?.ok ? await res.json().catch(() => null) : null;
    setComments((prev) =>
      prev.map((x) =>
        x._id === c._id ? (data ? { ...x, likes: data.likes, likedByMe: data.likedByMe } : { ...x, likes: c.likes, likedByMe: c.likedByMe }) : x,
      ),
    );
  }

  const toggle = (id) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const countReplies = (id) => (children.get(id) || []).reduce((n, r) => n + 1 + countReplies(r._id), 0);

  function renderComment(c, depth) {
    const kids = children.get(c._id) || [];
    const isCollapsed = collapsed.has(c._id);
    const mine = c.user && currentUserId && String(c.user._id) === String(currentUserId);
    return (
      <li key={c._id} className={styles.thread}>
        <div className={styles.comment}>
          <div className={styles.rail}>
            {c.user?._id ? (
              <Link href={`/travellers/${c.user._id}`} aria-label={`${c.user.name}'s profile`}>
                <UserAvatar user={c.user} size={depth ? 28 : 34} />
              </Link>
            ) : (
              <span className={styles.ghost} />
            )}
            {kids.length > 0 && !isCollapsed && (
              <button type="button" className={styles.line} onClick={() => toggle(c._id)} aria-label="Collapse thread" />
            )}
          </div>

          <div className={styles.commentBody}>
            <div className={styles.commentMeta}>
              {c.deleted ? (
                <span className={styles.commentTime}>deleted</span>
              ) : (
                <span className={styles.commentAuthor}>
                  {c.user?._id ? (
                    <Link href={`/travellers/${c.user._id}`} style={{ color: "inherit" }}>
                      {c.user.name}
                    </Link>
                  ) : (
                    c.user?.name
                  )}
                </span>
              )}
              <span className={styles.commentTime}>{timeAgo(c.createdAt)}</span>
              {isCollapsed && (
                <button type="button" className={styles.expand} onClick={() => toggle(c._id)}>
                  + {countReplies(c._id) + 1} hidden
                </button>
              )}
            </div>

            {!isCollapsed && (
              <>
                {editing === c._id ? (
                  <div className={styles.replyBox}>
                    <Composer
                      autoFocus
                      initial={c.text}
                      keepText
                      placeholder="Edit your comment"
                      submitLabel="Save"
                      onCancel={() => setEditing(null)}
                      onSubmit={(text) => edit(c._id, text)}
                    />
                  </div>
                ) : (
                <p className={`${styles.commentText} ${c.deleted ? styles.deletedText : ""}`}>
                  {c.deleted ? "This comment was deleted." : c.text}
                </p>
                )}

                {!c.deleted && editing !== c._id && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={`${styles.action} ${c.likedByMe ? styles.liked : ""}`}
                      onClick={() => like(c)}
                      aria-pressed={c.likedByMe}
                      aria-label={c.likedByMe ? "Unlike" : "Like"}
                    >
                      <Icon name="heart" size={15} filled={c.likedByMe} />
                      {c.likes > 0 && <span>{c.likes}</span>}
                    </button>
                    <button
                      type="button"
                      className={styles.action}
                      onClick={() => (isLoggedIn ? setReplyTo(replyTo === c._id ? null : c._id) : (window.location.href = "/login"))}
                    >
                      <Icon name="reply" size={15} />
                      Reply
                    </button>
                    {mine && (
                      <button type="button" className={styles.action} onClick={() => setEditing(c._id)}>
                        Edit
                      </button>
                    )}
                    {(mine || isAdmin) && (
                      <button type="button" className={styles.action} onClick={() => remove(c._id)}>
                        Delete
                      </button>
                    )}
                    {!mine && (
                      <ReportButton endpoint={endpoint} targetType="comment" targetId={c._id} isLoggedIn={isLoggedIn} />
                    )}
                  </div>
                )}

                {replyTo === c._id && (
                  <div className={styles.replyBox}>
                    <Composer
                      autoFocus
                      placeholder={`Reply to ${c.user?.name || "this comment"}…`}
                      submitLabel="Reply"
                      onCancel={() => setReplyTo(null)}
                      onSubmit={(text) => post(text, c._id)}
                    />
                  </div>
                )}
              </>
            )}

            {!isCollapsed && kids.length > 0 && (
              <ul className={`${styles.replies} ${depth + 1 >= MAX_INDENT ? styles.flat : ""}`}>
                {kids.map((k) => renderComment(k, depth + 1))}
              </ul>
            )}
          </div>
        </div>
      </li>
    );
  }

  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <h2 className={styles.heading}>Discussion</h2>
        {visibleCount > 0 && <span className={styles.count}>{visibleCount}</span>}
        {roots.length > 1 && (
          <div className={styles.sort} role="radiogroup" aria-label="Sort comments">
            {["top", "new"].map((s) => (
              <button key={s} type="button" role="radio" aria-checked={sort === s} className={sort === s ? styles.sortOn : undefined} onClick={() => setSort(s)}>
                {s === "top" ? "Top" : "New"}
              </button>
            ))}
          </div>
        )}
      </div>

      {isLoggedIn ? (
        <div className={styles.form}>
          <Composer placeholder="Share your experience, or ask a question…" onSubmit={(text) => post(text, null)} />
        </div>
      ) : (
        <div className={styles.loginPrompt}>
          <span className={styles.loginIcon}>
            <Icon name="comment" size={20} />
          </span>
          <span>
            <a href="/login" className={styles.loginLink}>
              Log in
            </a>{" "}
            to join the discussion
          </span>
        </div>
      )}

      {roots.length > 0 && <div className={styles.divider} />}

      {roots.length === 0 ? (
        <p className={styles.empty}>No comments yet. Start the discussion.</p>
      ) : (
        <ul className={styles.list}>{roots.map((c) => renderComment(c, 0))}</ul>
      )}
    </section>
  );
}
