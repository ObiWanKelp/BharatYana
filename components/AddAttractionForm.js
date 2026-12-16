"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CldUploadWidget } from "next-cloudinary";
import DiscoveryFields, { parseCoords } from "./DiscoveryFields";
import styles from "./AddAttractionForm.module.css";
import Icon from "@/components/Icon";

export default function AddAttractionForm({
  slug,
  subId,
  cityName,
  isLoggedIn,
}) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [category, setCategory] = useState("popular");
  const [placeCategory, setPlaceCategory] = useState("");
  const [coords, setCoords] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    if (!name.trim() || submitting) return;
    if (!placeCategory) {
      setError("Please pick a category, like cafe, beach or fort.");
      return;
    }

    const point = coords.trim() ? parseCoords(coords) : null;
    if (coords.trim() && !point) {
      setError("Location should look like: 26.91, 75.79");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess(false);

    try {
      const res = await fetch(
        `/api/places/${slug}/subplaces/${subId}/attractions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            image: image.trim() || undefined,
            category,
            placeCategory,
            ...(point && { lat: point.lat, lng: point.lng }),
          }),
        },
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message || "Failed to submit attraction.");
      } else {
        setSuccess(true);
        setName("");
        setDescription("");
        setImage("");
        setCategory("popular");
        setPlaceCategory("");
        setCoords("");
        router.refresh();
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!isLoggedIn) {
    return (
      <div className={styles.loginPrompt}>
        <span className={styles.loginIcon}><Icon name="pin" size={20} /></span>
        <span>
          <Link href="/login" className={styles.loginLink}>
            Log in
          </Link>{" "}
          to recommend a place to visit
          {cityName ? ` in ${cityName}` : ""}.
        </span>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        className={styles.openBtn}
        onClick={() => setOpen(true)}
      >
        + Recommend a place to visit
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <h3 className={styles.heading}>Recommend a place to visit</h3>

      <p className={styles.subheading}>
        Share a hidden gem, monument, viewpoint, beach, café or any place worth
        visiting{cityName ? ` in ${cityName}` : ""}.
      </p>

      <label className={styles.label}>
        Place name
        <input
          className={styles.input}
          type="text"
          placeholder="e.g. Cellular Jail"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          disabled={submitting}
          required
        />
      </label>

      <label className={styles.label}>
        Description
        <textarea
          className={styles.textarea}
          placeholder="Why should people visit this place?"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          maxLength={1000}
          disabled={submitting}
        />
      </label>

      <div className={styles.label}>
        Photo (optional)
        <CldUploadWidget
          uploadPreset="truly-indian"
          options={{
            maxFiles: 1,
            resourceType: "image",
            clientAllowedFormats: ["jpg", "jpeg", "png", "webp"],
          }}
          onSuccess={(result) => setImage(result.info.secure_url)}
        >
          {({ open: openWidget }) => (
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => openWidget()}
              disabled={submitting}
            >
              {image ? "Photo added. Change photo" : "Upload a photo"}
            </button>
          )}
        </CldUploadWidget>
      </div>

      <DiscoveryFields
        placeCategory={placeCategory}
        onPlaceCategory={setPlaceCategory}
        category={category}
        onCategory={setCategory}
        coords={coords}
        onCoords={setCoords}
        disabled={submitting}
      />

      {error && <p className={styles.error}>{error}</p>}

      {success && (
        <p className={styles.success}>
          Submitted! Your place to visit is pending admin review.
        </p>
      )}

      <div className={styles.actionsRow}>
        <button
          type="button"
          className={styles.cancelBtn}
          disabled={submitting}
          onClick={() => {
            setOpen(false);
            setError("");
            setSuccess(false);
          }}
        >
          Cancel
        </button>

        <button
          type="submit"
          className={styles.submitBtn}
          disabled={submitting || !name.trim()}
        >
          {submitting ? "Submitting…" : "Submit"}
        </button>
      </div>
    </form>
  );
}
