"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RemovalActions({ requestId }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function act(action) {
    setBusy(action);
    setError("");
    try {
      const res = await fetch(`/api/admin/removal-requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed.");
      router.refresh();
    } catch (e) {
      setError(e.message);
      setBusy("");
    }
  }

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" className="btn" style={{ background: "#B23A2B", color: "#fff", fontSize: "0.825rem", padding: "0.45rem 1rem" }} onClick={() => act("approve")} disabled={!!busy}>
        {busy === "approve" ? "Removing…" : "Remove it"}
      </button>
      <button type="button" className="btn btn-ghost" style={{ fontSize: "0.825rem", padding: "0.45rem 1rem" }} onClick={() => act("decline")} disabled={!!busy}>
        {busy === "decline" ? "Declining…" : "Keep it"}
      </button>
      {error && <span style={{ color: "#B23A2B", fontSize: "0.8rem" }}>{error}</span>}
    </div>
  );
}
