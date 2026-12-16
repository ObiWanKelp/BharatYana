"use client";
import { useState } from "react";
import Link from "next/link";
import styles from "./AddRecommendationForm.module.css";
import { CldUploadWidget } from "next-cloudinary";
import DiscoveryFields, { parseCoords } from "./DiscoveryFields";
import Icon from "@/components/Icon";

const EMPTY = { name: "", image: "", description: "", category: "popular", placeCategory: "", coords: "", placeType: "" };

export default function AddRecommendationForm({ slug, placeName, isLoggedIn }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function handleClose() {
    setOpen(false);
    setError("");
    // keep success message visible briefly then reset
    if (!success) setForm(EMPTY);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.placeType) {
      setError("Please choose whether it's an area or a single spot.");
      return;
    }
    if (!form.placeCategory) {
      setError("Please pick a category, like cafe, beach or fort.");
      return;
    }
    const point = form.coords.trim() ? parseCoords(form.coords) : null;
    if (form.coords.trim() && !point) {
      setError("Location should look like: 26.91, 75.79");
      return;
    }
    setLoading(true);

    try {
      const res = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stateSlug: slug, // pre-scoped to current place
          name: form.name,
          image: form.image || undefined,
          description: form.description || undefined,
          category: form.category,
          placeCategory: form.placeCategory,
          placeType: form.placeType,
          ...(point && { lat: point.lat, lng: point.lng }),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Submission failed. Please try again.");
      } else {
        setSuccess(true);
        setForm(EMPTY);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.triggerRow}>
        <div className={styles.triggerLabel}>
          <h3>Know a great spot here?</h3>
          <p>Recommend a destination within {placeName}.</p>
        </div>

        {isLoggedIn ? (
          <button
            className={`${styles.triggerBtn} ${open ? styles.open : ""}`}
            onClick={() => {
              setOpen((v) => !v);
              setSuccess(false);
              setError("");
            }}
          >
            {open ? "Close" : "Add a recommendation"}
          </button>
        ) : (
          <span /> /* nudge rendered below */
        )}
      </div>

      {/* Not logged in */}
      {!isLoggedIn && (
        <div className={styles.loginNudge}>
          <span><Icon name="lock" size={18} /></span>
          <span>
            <Link href="/login">Log in</Link> or{" "}
            <Link href="/register">register</Link> to recommend a destination
            within {placeName}.
          </span>
        </div>
      )}

      {/* Inline form */}
      {isLoggedIn && open && (
        <div className={styles.formPanel}>
          <div className={styles.formHeader}>
            <span>New Recommendation</span>
            <span className={styles.statePill}><Icon name="pin" size={14} /> {placeName}</span>
          </div>

          <div className={styles.formBody}>
            {success ? (
              <div
                className="alert alert-success"
                style={{ marginBottom: "1rem" }}
              >
                Submitted! Your recommendation is pending admin review.
              </div>
            ) : null}

            {error && <div className="alert alert-error">{error}</div>}

            {!success && (
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label htmlFor="rec-name">Destination name *</label>
                  <input
                    id="rec-name"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    required
                    placeholder="e.g. Udaipur"
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <label>Destination Image</label>

                  <CldUploadWidget
                    uploadPreset="truly-indian"
                    options={{
                      maxFiles: 1,
                      resourceType: "image",
                      clientAllowedFormats: ["jpg", "jpeg", "png", "webp"],
                    }}
                    onSuccess={(result) => {
                      setForm((prev) => ({
                        ...prev,
                        image: result.info.secure_url,
                      }));
                    }}
                  >
                    {({ open }) => (
                      <div className={styles.uploadArea} onClick={() => open()}>
                        {form.image ? (
                          <div className={styles.previewWrapper}>
                            <img
                              src={form.image}
                              alt="Preview"
                              className={styles.preview}
                            />

                            <button
                              type="button"
                              className={styles.changeBtn}
                              onClick={(e) => {
                                e.stopPropagation();
                                open();
                              }}
                            >
                              Change image
                            </button>

                            <div className={styles.uploadSuccess}>
                              Image uploaded
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className={styles.uploadIcon}><Icon name="camera" size={26} strokeWidth={1.4} /></div>
                            <div>
                              <h4>Add a photo</h4>
                              <p>Click to upload from your device</p>
                            </div>
                            <span>JPG, PNG or WEBP</span>
                          </>
                        )}
                      </div>
                    )}
                  </CldUploadWidget>
                </div>

                <div className="form-group">
                  <label htmlFor="rec-description">Why visit?</label>
                  <textarea
                    id="rec-description"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Tell travellers what makes this place special…"
                    rows={3}
                  />
                </div>

                <DiscoveryFields
                  placeType={form.placeType}
                  onPlaceType={(placeType) => setForm((p) => ({ ...p, placeType }))}
                  placeCategory={form.placeCategory}
                  onPlaceCategory={(placeCategory) => setForm((p) => ({ ...p, placeCategory }))}
                  category={form.category}
                  onCategory={(category) => setForm((p) => ({ ...p, category }))}
                  coords={form.coords}
                  onCoords={(coords) => setForm((p) => ({ ...p, coords }))}
                  disabled={loading}
                />

                <div className={styles.submitRow}>
                  <button
                    type="submit"
                    className={styles.submitBtn}
                    disabled={loading}
                  >
                    {loading ? "Submitting…" : "Submit for review"}
                  </button>
                  <button
                    type="button"
                    className={styles.cancelBtn}
                    onClick={handleClose}
                  >
                    Cancel
                  </button>
                  <span className={styles.pendingNote}>
                    Recommendations go live after admin approval.
                  </span>
                </div>
              </form>
            )}

            {success && (
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => {
                  setSuccess(false);
                  setOpen(false);
                  setForm(EMPTY);
                }}
                style={{ marginTop: "0.25rem" }}
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
