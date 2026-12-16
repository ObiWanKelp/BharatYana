"use client";
// Edit / delete controls for a city, spot or place inside an area. Shown to
// the person who recommended it and to admins (who also get type, status
// and review controls).
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CldUploadWidget } from "next-cloudinary";
import CategoryPicker from "@/components/categories/CategoryPicker";
import styles from "./ManagePlace.module.css";

const CATS = [
  { id: "popular", label: "Popular" },
  { id: "underrated", label: "Underrated" },
  { id: "rare", label: "Rare" },
];

/**
 * props:
 *  endpoint   /api/places/:slug/subplaces/:subId[/attractions/:id]
 *  initial    { name, description, image, placeCategory, category, lat, lng, placeType, status }
 *  isAdmin, isOwner, isAttraction, parentHref (where to go after deleting)
 *  tone       "dark" on the dark hero
 */
export default function ManagePlace({ endpoint, initial, isAdmin, isOwner, isAttraction, parentHref, tone = "dark", stay = false, buttonLabel = "Edit or delete", showWho = true }) {
  const router = useRouter();
  const dialog = useRef(null);
  const [form, setForm] = useState(() => ({
    name: initial.name || "",
    description: initial.description || "",
    image: initial.image || "",
    placeCategory: initial.placeCategory || (isAdmin ? "none" : ""),
    category: initial.category || "popular",
    lat: initial.lat ?? "",
    lng: initial.lng ?? "",
    placeType: initial.placeType || "area",
    status: initial.status || "approved",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  function open() {
    setError("");
    setConfirmDelete(false);
    dialog.current?.showModal();
  }
  const close = () => dialog.current?.close();

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      name: form.name,
      description: form.description,
      image: form.image || "",
      category: form.category,
      ...(form.placeCategory && { placeCategory: form.placeCategory }),
      ...(form.lat !== "" && form.lng !== "" && { lat: form.lat, lng: form.lng }),
      ...(isAdmin && { status: form.status, ...(!isAttraction && { placeType: form.placeType }) }),
    };
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setError(data.message || "Couldn't save. Try again.");
    close();
    if (!stay && isAdmin && form.status !== "approved") router.push(parentHref);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    setError("");
    const res = await fetch(endpoint, { method: "DELETE" }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setError(data.message || "Couldn't delete. Try again.");
    if (data.deleted) {
      close();
      if (!stay) router.push(parentHref);
      router.refresh();
    } else {
      close();
      setNotice(data.message);
    }
  }

  return (
    <div className={`${styles.bar} ${tone === "dark" ? styles.dark : ""}`}>
      {showWho && <span className={styles.who}>{isOwner ? "You recommended this." : "Admin"}</span>}
      <button type="button" className={styles.trigger} onClick={open}>
        {buttonLabel}
      </button>
      {notice && <span className={styles.notice} role="status">{notice}</span>}

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="manage-title">
        <form onSubmit={save} className={styles.form}>
          <div className={styles.head}>
            <h2 id="manage-title">Edit {initial.name}</h2>
            <button type="button" className={styles.x} onClick={close} aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 4l10 10M14 4 4 14" /></svg>
            </button>
          </div>

          <label className={styles.field}>
            <span>Name</span>
            <input value={form.name} onChange={(e) => set("name")(e.target.value)} minLength={2} maxLength={100} required />
          </label>

          <label className={styles.field}>
            <span>Description</span>
            <textarea value={form.description} onChange={(e) => set("description")(e.target.value)} maxLength={1000} rows={4} />
          </label>

          <div className={styles.field}>
            <span>What is it?</span>
            <CategoryPicker id="manage-category" value={form.placeCategory} onChange={set("placeCategory")} allowNone={isAdmin} />
          </div>

          <fieldset className={styles.field}>
            <legend>How well known is it?</legend>
            <div className={styles.segs}>
              {CATS.map((c) => (
                <label key={c.id} className={`${styles.seg} ${form.category === c.id ? styles.segOn : ""}`}>
                  <input type="radio" name="manage-cat" value={c.id} checked={form.category === c.id} onChange={() => set("category")(c.id)} />
                  {c.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className={styles.field}>
            <span>Cover photo</span>
            <CldUploadWidget
              uploadPreset="truly-indian"
              options={{ maxFiles: 1, multiple: false, resourceType: "image", clientAllowedFormats: ["jpg", "jpeg", "png", "webp"], maxFileSize: 8_000_000 }}
              onSuccess={(r) => set("image")(r.info.secure_url)}
            >
              {({ open: openUpload }) => (
                <div className={styles.photoRow}>
                  {form.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.image} alt="" className={styles.thumb} />
                  ) : (
                    <span className={styles.noPhoto}>No cover photo</span>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => openUpload()}>
                    {form.image ? "Replace" : "Upload"}
                  </button>
                  {form.image && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => set("image")("")}>
                      Remove
                    </button>
                  )}
                </div>
              )}
            </CldUploadWidget>
          </div>

          <div className={styles.row2}>
            <label className={styles.field}>
              <span>Latitude</span>
              <input inputMode="decimal" value={form.lat} onChange={(e) => set("lat")(e.target.value)} placeholder="e.g. 24.58" />
            </label>
            <label className={styles.field}>
              <span>Longitude</span>
              <input inputMode="decimal" value={form.lng} onChange={(e) => set("lng")(e.target.value)} placeholder="e.g. 73.68" />
            </label>
          </div>

          {isAdmin && (
            <div className={styles.row2}>
              {!isAttraction && (
                <label className={styles.field}>
                  <span>Type</span>
                  <select value={form.placeType} onChange={(e) => set("placeType")(e.target.value)}>
                    <option value="area">Area (city, town, region)</option>
                    <option value="spot">Single spot</option>
                  </select>
                </label>
              )}
              <label className={styles.field}>
                <span>Status</span>
                <select value={form.status} onChange={(e) => set("status")(e.target.value)}>
                  <option value="approved">Approved (visible)</option>
                  <option value="pending">Pending review</option>
                  <option value="rejected">Removed</option>
                </select>
              </label>
            </div>
          )}

          {error && <p className={styles.error} role="alert">{error}</p>}

          <div className={styles.actions}>
            {confirmDelete ? (
              <div className={styles.confirm}>
                <span>Delete {initial.name}?</span>
                <button type="button" className={`btn btn-sm ${styles.danger}`} onClick={remove} disabled={busy}>
                  Yes, delete
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </button>
              </div>
            ) : (
              <button type="button" className={styles.deleteLink} onClick={() => setConfirmDelete(true)}>
                Delete this place
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
