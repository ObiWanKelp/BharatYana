"use client";
// Deletes a photo straight away (its uploader or an admin), after a second tap.
import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "@/components/ReportButton.module.css";

export default function DeletePhotoButton({ endpoint, photoId, label = "Delete my photo" }) {
  const router = useRouter();
  const [step, setStep] = useState("idle"); // idle | confirm | busy | error
  async function go() {
    setStep("busy");
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ photoId }),
    }).catch(() => null);
    if (!res?.ok) return setStep("error");
    setStep("idle");
    router.refresh();
  }
  if (step === "confirm" || step === "busy") {
    return (
      <span className={`${styles.wrap} ${styles.dark}`} style={{ display: "inline-flex", gap: 6 }}>
        <button type="button" className={styles.trigger} onClick={go} disabled={step === "busy"}>
          {step === "busy" ? "Deleting…" : "Yes, delete"}
        </button>
        <button type="button" className={styles.trigger} onClick={() => setStep("idle")}>
          Cancel
        </button>
      </span>
    );
  }
  return (
    <span className={`${styles.wrap} ${styles.dark}`}>
      <button type="button" className={styles.trigger} onClick={() => setStep("confirm")}>
        {step === "error" ? "Couldn't delete. Try again" : label}
      </button>
    </span>
  );
}
