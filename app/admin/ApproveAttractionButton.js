"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";

export default function ApproveAttractionButton({
  placeId,
  subplaceId,
  attractionId,
}) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function handleApprove() {
    setError("");
    setLoading(true);

    try {
      const res = await fetch(
        `/api/admin/places/${placeId}/approve-attraction`,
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
        setError(data.message || "Failed to approve.");
      }
    } catch {
      setError("Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <span style={{ fontSize: "0.8rem", color: "var(--success)" }}>
        <Icon name="check" size={14} /> Approved
      </span>
    );
  }

  return (
    <>
      <button
        onClick={handleApprove}
        className="btn btn-primary"
        disabled={loading}
        style={{ fontSize: "0.825rem", padding: "0.45rem 1rem" }}
      >
        {loading ? "Approving…" : "Approve"}
      </button>

      {error && (
        <p style={{ color: "red", fontSize: "0.85rem", marginTop: "0.5rem" }}>
          {error}
        </p>
      )}
    </>
  );
}
