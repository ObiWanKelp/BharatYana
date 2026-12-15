"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";

export default function RejectAttractionButton({
  placeId,
  subplaceId,
  attractionId,
}) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function handleReject() {
    setError("");
    setLoading(true);

    try {
      const res = await fetch(
        `/api/admin/places/${placeId}/reject-attraction`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            subplaceId,
            attractionId,
          }),
        },
      );

      if (res.ok) {
        setDone(true);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Failed to reject.");
      }
    } catch {
      setError("Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <span style={{ fontSize: "0.8rem", color: "var(--error)" }}>
        <Icon name="close" size={14} /> Rejected
      </span>
    );
  }

  return (
    <>
      <button
        onClick={handleReject}
        className="btn"
        disabled={loading}
        style={{
          background: "#dc2626",
          color: "white",
          fontSize: "0.825rem",
          padding: "0.45rem 1rem",
        }}
      >
        {loading ? "Rejecting…" : "Reject"}
      </button>

      {error && (
        <p style={{ color: "red", fontSize: "0.85rem", marginTop: "0.5rem" }}>
          {error}
        </p>
      )}
    </>
  );
}
