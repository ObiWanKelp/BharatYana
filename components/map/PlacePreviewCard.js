"use client";
import CategoryTag from "@/components/categories/CategoryTag";
import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import styles from "./PlacePreviewCard.module.css";

const LABEL = { popular: "Popular", underrated: "Underrated", rare: "Rare" };

/**
 * Floating card for a place clicked on the state map. Clicking the card opens
 * the place page. Positioned next to its marker; falls back to the bottom of
 * the map when the place has no marker.
 */
export default function PlacePreviewCard({ item, viewer, anchor, onOpen, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  // anchor: { x, y, t, svg } for the d3 maps, or { px: { x, y } } in pixels
  // relative to the card's container for MapLibre maps.
  useLayoutEffect(() => {
    if ((!anchor?.svg && !anchor?.px) || !ref.current) {
      setPos(null);
      return;
    }
    const container = ref.current.offsetParent;
    if (!container) return;
    const box = container.getBoundingClientRect();
    let sx, sy;
    if (anchor.px) {
      sx = anchor.px.x;
      sy = anchor.px.y;
    } else {
      const svg = anchor.svg;
      const [vx, vy] = anchor.t.apply([anchor.x, anchor.y]);
      const pt = svg.createSVGPoint();
      pt.x = vx;
      pt.y = vy;
      const screen = pt.matrixTransform(svg.getScreenCTM());
      sx = screen.x - box.left;
      sy = screen.y - box.top;
    }
    const cw = ref.current.offsetWidth;
    const ch = ref.current.offsetHeight;
    let left = sx + 18;
    let top = sy - ch / 2;
    if (left + cw > box.width - 12) left = sx - cw - 18;
    top = Math.max(12, Math.min(top, box.height - ch - 12));
    left = Math.max(12, left);
    setPos({ left, top });
  }, [anchor?.x, anchor?.y, anchor?.t, anchor?.svg, anchor?.px?.x, anchor?.px?.y, item.id]);

  const style = pos ? { left: pos.left, top: pos.top } : undefined;

  if (item.locked) {
    const have = viewer?.contributions ?? 0;
    const need = viewer?.required ?? 3;
    return (
      <div ref={ref} className={`${styles.card} ${styles.locked} ${pos ? "" : styles.docked}`} style={style}>
        <button type="button" className={styles.x} onClick={onClose} aria-label="Close preview">×</button>
        <div className={styles.lockArt} aria-hidden>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        </div>
        <div className={styles.body}>
          <span className="pill pill-rare">Rare</span>
          <h3 className={styles.name}>A hidden place somewhere in this circle</h3>
          <p className={styles.desc}>
            {viewer?.loggedIn
              ? `Rare places unlock after ${need} of your recommendations are approved. You're at ${have} of ${need}.`
              : `Sign in and get ${need} recommendations approved to see rare places.`}
          </p>
          {!viewer?.loggedIn && (
            <Link href="/login" className={styles.cta}>Sign in →</Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`${styles.card} ${pos ? "" : styles.docked}`}
      style={style}
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      aria-label={`Open ${item.name}`}
    >
      <button
        type="button"
        className={styles.x}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Close preview"
      >
        ×
      </button>
      <div className={styles.media}>
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" loading="lazy" />
        ) : (
          <div className={styles.placeholder} aria-hidden>
            {item.name.slice(0, 1)}
          </div>
        )}
      </div>
      <div className={styles.body}>
        <span className={`pill pill-${item.category}`}>{LABEL[item.category]}</span>
        <CategoryTag id={item.placeCategory} size="sm" />
        <h3 className={styles.name}>{item.name}</h3>
        <p className={styles.where}>
          {item.kind === "city" ? item.stateName : `${item.cityName}, ${item.stateName}`}
          {(() => {
            const tips = item.tipPins?.length ?? item.tipCount ?? 0;
            return item.placeType === "spot" && tips > 0 ? ` · ${tips} pinned tip${tips > 1 ? "s" : ""}` : null;
          })()}
        </p>
        {item.description && <p className={styles.desc}>{item.description}</p>}
        <div className={styles.meta}>
          <span>{item.avgRating > 0 ? `★ ${item.avgRating.toFixed(1)} (${item.totalRatings})` : "Not rated yet"}</span>
          {item.totalVisits > 0 && <span>{item.totalVisits} visited</span>}
        </div>
        <span className={styles.cta}>View place →</span>
      </div>
    </div>
  );
}
