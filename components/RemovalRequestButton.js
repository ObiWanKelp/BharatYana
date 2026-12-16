"use client";
// "Request removal" for something you posted (a place you recommended or a
// photo you added). The request goes to the admin panel.
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import styles from "./ReportButton.module.css";

const NOUN = { subplace: "place", attraction: "place", photo: "photo" };

/**
 * props: targetType ("subplace" | "attraction" | "photo"), slug, subId,
 *        attractionId?, photoId?, tone ("light" | "dark"), label?,
 *        isArea (an area others can add places inside)
 */
export default function RemovalRequestButton({ targetType, slug, subId, attractionId, photoId, tone = "light", label, isArea = false }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, setState] = useState({ busy: false, done: "", error: "" });
  const ref = useRef(null);
  const noun = NOUN[targetType] || "post";

  useEffect(() => {
    if (!open) return;
    const away = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function send() {
    setState({ busy: true, done: "", error: "" });
    try {
      const res = await fetch("/api/removal-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, slug, subId, attractionId, photoId, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Couldn't send the request.");
      setState({ busy: false, done: data.message || "Sent.", error: "" });
    } catch (e) {
      setState({ busy: false, done: "", error: e.message });
    }
  }

  return (
    <span className={`${styles.wrap} ${styles[tone]}`} ref={ref}>
      <button type="button" className={styles.trigger} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon name="close" size={12} />
        <span>{label || "Request removal"}</span>
      </button>
      {open && (
        <div className={styles.pop} role="dialog" aria-label={`Remove your ${noun}`}>
          {state.done ? (
            <p className={styles.msg}>{state.done}</p>
          ) : (
            <>
              <p className={styles.head}>Take down your {noun}?</p>
              <p className={styles.msg}>
                An admin will review your request and remove it from the site.
                {isArea ? " Places others added inside it may be hidden too." : ""}
              </p>
              <textarea
                className={styles.note}
                placeholder="Why? (optional)"
                maxLength={500}
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              {state.error && <p className={styles.error}>{state.error}</p>}
              <div className={styles.actions}>
                <button type="button" className={styles.cancel} onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary" onClick={send} disabled={state.busy}>
                  {state.busy ? "Sending…" : "Send request"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </span>
  );
}
