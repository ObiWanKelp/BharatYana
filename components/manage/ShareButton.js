"use client";
// Share a page: the phone's share sheet where there is one, otherwise a
// small menu with copy link and WhatsApp.
import { useEffect, useRef, useState } from "react";
import styles from "./ShareButton.module.css";

export default function ShareButton({ title, text, tone = "dark", label = "Share" }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const url = () => window.location.origin + window.location.pathname;

  async function share() {
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, text, url: url() });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    setOpen((o) => !o);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
    } catch {
      const t = document.createElement("textarea");
      t.value = url();
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const wa = () => `https://wa.me/?text=${encodeURIComponent(`${text ? text + " " : ""}${url()}`)}`;

  return (
    <span className={`${styles.wrap} ${tone === "dark" ? styles.dark : ""}`} ref={ref}>
      <button type="button" className={styles.trigger} onClick={share} aria-expanded={open} aria-haspopup="menu">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 10V2M5 5l3-3 3 3M3 9v4.5h10V9" /></svg>
        {label}
      </button>
      {open && (
        <span className={styles.menu} role="menu">
          <button type="button" role="menuitem" onClick={copy}>
            {copied ? "Link copied" : "Copy link"}
          </button>
          <a role="menuitem" href={wa()} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            Share on WhatsApp
          </a>
        </span>
      )}
      <span className="sr-only" aria-live="polite">{copied ? "Link copied" : ""}</span>
    </span>
  );
}
