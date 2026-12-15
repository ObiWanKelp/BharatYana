"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import styles from "./ReportButton.module.css";

const REASONS = [
  { id: "spam", label: "Spam or ads" },
  { id: "offensive", label: "Offensive" },
  { id: "wrong", label: "Wrong or misleading" },
  { id: "privacy", label: "Shows someone's private info" },
  { id: "other", label: "Something else" },
];

/** Parses /api/places/<slug>/subplaces/<subId>[/attractions/<id>]/… */
function targetFrom(endpoint) {
  const m = /\/api\/places\/([^/]+)\/subplaces\/([^/]+)(?:\/attractions\/([^/]+))?/.exec(endpoint || "");
  return m ? { slug: m[1], subId: m[2], attractionId: m[3] } : null;
}

/** Small "Report" link with a reason picker. Reports go to the admin panel. */
export default function ReportButton({ endpoint, targetType, targetId, isLoggedIn, tone = "light" }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState({ busy: false, done: "", error: "" });
  const ref = useRef(null);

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

  const target = targetType === "avatar" ? {} : targetFrom(endpoint);
  if (!target || !targetId) return null;

  async function send() {
    if (!reason) return setState({ busy: false, done: "", error: "Pick a reason." });
    setState({ busy: true, done: "", error: "" });
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...target, targetType, targetId, reason, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not send the report.");
      setState({ busy: false, done: data.message || "Thanks.", error: "" });
    } catch (e) {
      setState({ busy: false, done: "", error: e.message });
    }
  }

  return (
    <span className={`${styles.wrap} ${styles[tone]}`} ref={ref}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title="Report"
      >
        <Icon name="flag" size={13} />
        <span>Report</span>
      </button>
      {open && (
        <div className={styles.pop} role="dialog" aria-label="Report">
          {!isLoggedIn ? (
            <p className={styles.msg}>
              <a href="/login">Log in</a> to report something.
            </p>
          ) : state.done ? (
            <p className={styles.msg}>{state.done}</p>
          ) : (
            <>
              <p className={styles.head}>
                What&apos;s wrong with this {targetType === "avatar" ? "profile picture" : targetType}?
              </p>
              <div className={styles.reasons}>
                {REASONS.map((r) => (
                  <label key={r.id} className={reason === r.id ? styles.on : undefined}>
                    <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} />
                    {r.label}
                  </label>
                ))}
              </div>
              <textarea
                className={styles.note}
                placeholder="Anything else? (optional)"
                maxLength={300}
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              {state.error && <p className={styles.error}>{state.error}</p>}
              <div className={styles.actions}>
                <button type="button" className={styles.cancel} onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary" onClick={send} disabled={state.busy}>
                  {state.busy ? "Sending…" : "Send report"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </span>
  );
}
