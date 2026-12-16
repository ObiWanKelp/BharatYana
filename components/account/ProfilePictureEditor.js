"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CldUploadWidget } from "next-cloudinary";
import UserAvatar from "@/components/UserAvatar";
import styles from "./ProfilePictureEditor.module.css";

/** Your profile picture, with change and remove. Shown publicly on your profile, photos, tips and comments. */
export default function ProfilePictureEditor({ name, initialPicture, tone }) {
  const router = useRouter();
  const [picture, setPicture] = useState(initialPicture);
  const [state, setState] = useState({ busy: false, error: "" });

  async function save(url) {
    setState({ busy: true, error: "" });
    try {
      const res = await fetch("/api/account/picture", {
        method: url ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: url ? JSON.stringify({ url }) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Couldn't update your picture.");
      setPicture(data.picture);
      setState({ busy: false, error: "" });
      router.refresh();
    } catch (e) {
      setState({ busy: false, error: e.message });
    }
  }

  return (
    <div className={`${styles.wrap} ${tone === "dark" ? styles.dark : ""}`}>
      <UserAvatar user={{ name, picture }} size={84} />
      <div className={styles.actions}>
        <CldUploadWidget
          uploadPreset="truly-indian"
          options={{
            maxFiles: 1,
            multiple: false,
            resourceType: "image",
            clientAllowedFormats: ["jpg", "jpeg", "png", "webp"],
            maxFileSize: 5_000_000,
            sources: ["local", "camera"],
            cropping: true,
            croppingAspectRatio: 1,
            showSkipCropButton: false,
          }}
          onSuccess={(result) => save(result.info.secure_url)}
        >
          {({ open }) => (
            <button type="button" className={styles.link} onClick={() => open()} disabled={state.busy}>
              {state.busy ? "Saving…" : picture ? "Change picture" : "Add a profile picture"}
            </button>
          )}
        </CldUploadWidget>
        {picture && !state.busy && (
          <button type="button" className={`${styles.link} ${styles.muted}`} onClick={() => save(null)}>
            Remove
          </button>
        )}
      </div>
      {state.error && <p className={styles.error}>{state.error}</p>}
    </div>
  );
}
