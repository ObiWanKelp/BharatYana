"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CldUploadWidget } from "next-cloudinary";
import Icon from "@/components/Icon";
import styles from "./PhotoUploader.module.css";

/**
 * "Add your photos" bar. Compact until a photo is chosen, then it opens up to
 * show a large preview to confirm before posting.
 */
export default function PhotoUploader({ endpoint, isLoggedIn, placeName }) {
  const router = useRouter();
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState({ busy: false, error: "", done: false });

  async function post() {
    setStatus({ busy: true, error: "", done: false });
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: preview }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatus({ busy: false, error: data.message || "Couldn't add the photo.", done: false });
      return;
    }
    setPreview(null);
    setStatus({ busy: false, error: "", done: data.pending ? "pending" : "live" });
    router.refresh();
  }

  const open = Boolean(preview);

  return (
    <div className={`${styles.box} ${open ? styles.open : ""}`}>
      <div className={styles.bar}>
        <span className={styles.icon}>
          <Icon name="image" size={18} />
        </span>
        <div className={styles.text}>
          <span className={styles.title}>Add your photos</span>
          <span className={styles.sub}>
            {status.done === "pending" ? "Thanks! Your photo will appear once an admin approves it." : status.done ? "Thanks! Your photo is now in the gallery." : `Been to ${placeName}? Help others see it.`}
          </span>
        </div>
        {!isLoggedIn ? (
          <Link href="/login" className={styles.action}>Log in to add</Link>
        ) : (
          <CldUploadWidget
            uploadPreset="truly-indian"
            options={{
              maxFiles: 1,
              multiple: false,
              resourceType: "image",
              clientAllowedFormats: ["jpg", "jpeg", "png", "webp"],
              maxFileSize: 8_000_000,
              sources: ["local", "camera"],
            }}
            onSuccess={(result) => {
              setStatus({ busy: false, error: "", done: false });
              setPreview(result.info.secure_url);
            }}
          >
            {({ open: openWidget }) => (
              <button type="button" className={styles.action} onClick={() => openWidget()} disabled={status.busy}>
                {preview ? "Choose another" : "Upload"}
              </button>
            )}
          </CldUploadWidget>
        )}
      </div>

      <div className={styles.expand} aria-hidden={!open}>
        <div className={styles.expandInner}>
          {preview && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Your photo, ready to post" className={styles.preview} />
              {status.error && <p className={styles.error}>{status.error}</p>}
              <div className={styles.row}>
                <button type="button" className="btn btn-primary" onClick={post} disabled={status.busy}>
                  {status.busy ? "Posting…" : "Post photo"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setPreview(null)} disabled={status.busy}>
                  Discard
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
