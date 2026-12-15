"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function PhotoReviewActions(props) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function act(action) {
    setBusy(action);
    setError("");
    try {
      const res = await fetch("/api/admin/photos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...props, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed.");
      router.refresh();
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  }

  const btn = { fontSize: "0.8rem", padding: "0.4rem 0.85rem" };
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" className="btn btn-primary" style={btn} onClick={() => act("approve")} disabled={!!busy}>
        {busy === "approve" ? "Approving…" : "Approve"}
      </button>
      <button type="button" className="btn btn-ghost" style={btn} onClick={() => act("reject")} disabled={!!busy}>
        {busy === "reject" ? "Rejecting…" : "Reject"}
      </button>
      {error && <span style={{ color: "#B23A2B", fontSize: "0.8rem" }}>{error}</span>}
    </div>
  );
}
