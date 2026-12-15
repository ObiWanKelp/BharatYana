"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CldUploadWidget } from "next-cloudinary";
import Icon from "@/components/Icon";
import { parseCoords } from "@/components/DiscoveryFields";
import ReportButton from "@/components/ReportButton";
import UserAvatar from "@/components/UserAvatar";
import styles from "./TipsSection.module.css";

function timeAgo(d) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.round(s / 86400)} d ago`;
  return new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

/**
 * Tips for a spot: short practical advice with an optional photo and an
 * optional pin (e.g. "the best sunset view is from the rocks at the north end").
 */
export default function TipsSection({ endpoint, placeName, initialTips, isLoggedIn, currentUserId, isAdmin }) {
  const router = useRouter();
  const [tips, setTips] = useState(initialTips);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState("");
  const [coords, setCoords] = useState("");
  const [state, setState] = useState({ busy: false, error: "" });

  async function submit(e) {
    e.preventDefault();
    const point = coords.trim() ? parseCoords(coords) : null;
    if (coords.trim() && !point) {
      setState({ busy: false, error: "Pin should look like: 11.98, 92.95" });
      return;
    }
    setState({ busy: true, error: "" });
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, photo: photo || undefined, ...(point || {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setState({ busy: false, error: data.message || "Couldn't share the tip." });
      return;
    }
    setTips((t) => [data.tip, ...t]);
    setText("");
    setPhoto("");
    setCoords("");
    setOpen(false);
    setState({ busy: false, error: "" });
    router.refresh();
  }

  async function remove(id) {
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipId: id }),
    });
    if (res.ok) setTips((t) => t.filter((x) => x._id !== id));
  }

  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <div>
          <h2 className={styles.title}>Tips from travellers</h2>
          <p className={styles.sub}>Know a good spot at {placeName}, the best time to go, or what to skip? Share it here.</p>
        </div>
        {isLoggedIn ? (
          !open && (
            <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
              Share a tip
            </button>
          )
        ) : (
          <Link href="/login" className="btn btn-secondary">Log in to share a tip</Link>
        )}
      </div>

      {open && (
        <form className={styles.form} onSubmit={submit}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Walk 10 minutes north past the last shack. The rocks there have the best sunset view and almost no one goes."
            maxLength={500}
            rows={3}
            required
            disabled={state.busy}
          />
          <div className={styles.extras}>
            <CldUploadWidget
              uploadPreset="truly-indian"
              options={{ maxFiles: 1, multiple: false, resourceType: "image", clientAllowedFormats: ["jpg", "jpeg", "png", "webp"], maxFileSize: 8_000_000 }}
              onSuccess={(r) => setPhoto(r.info.secure_url)}
            >
              {({ open: openWidget }) => (
                <button type="button" className={styles.chip} onClick={() => openWidget()} disabled={state.busy}>
                  <Icon name="camera" size={15} /> {photo ? "Photo added" : "Add photo"}
                </button>
              )}
            </CldUploadWidget>
            <label className={styles.pin}>
              <Icon name="pin" size={15} />
              <input
                value={coords}
                onChange={(e) => setCoords(e.target.value)}
                placeholder="Pin (optional): lat, lng"
                inputMode="decimal"
                disabled={state.busy}
              />
            </label>
            <span className={styles.count}>{text.length}/500</span>
          </div>
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Tip photo preview" className={styles.preview} />
          )}
          {state.error && <p className={styles.error}>{state.error}</p>}
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary" disabled={state.busy || text.trim().length < 3}>
              {state.busy ? "Sharing…" : "Share tip"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={state.busy}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {tips.length === 0 ? (
        <p className={styles.empty}>No tips yet. Be the first to share one.</p>
      ) : (
        <ul className={styles.list}>
          {tips.map((t) => (
            <li key={t._id} className={styles.tip}>
              <div className={styles.meta}>
                {t.user?._id ? (
                  <Link href={`/travellers/${t.user._id}`} aria-label={`${t.user.name}'s profile`}>
                    <UserAvatar user={t.user} size={26} />
                  </Link>
                ) : (
                  <UserAvatar user={t.user} size={26} />
                )}
                {t.user?._id ? (
                  <Link href={`/travellers/${t.user._id}`} className={styles.author}>{t.user?.name || "Traveller"}</Link>
                ) : (
                  <span className={styles.author}>Traveller</span>
                )}
                <span className={styles.dot}>·</span>
                <span>{timeAgo(t.createdAt)}</span>
                {t.location && (
                  <a
                    className={styles.pinLink}
                    href={`https://www.google.com/maps?q=${t.location.lat},${t.location.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Icon name="pin" size={13} /> Pinned spot
                  </a>
                )}
                {(currentUserId === t.user?._id || isAdmin) ? (
                  <button type="button" className={styles.remove} onClick={() => remove(t._id)}>
                    Remove
                  </button>
                ) : (
                  <span className={styles.remove}>
                    <ReportButton endpoint={endpoint} targetType="tip" targetId={t._id} isLoggedIn={isLoggedIn} />
                  </span>
                )}
              </div>
              <p className={styles.text}>{t.text}</p>
              {t.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.photo} alt="" className={styles.photo} loading="lazy" />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
