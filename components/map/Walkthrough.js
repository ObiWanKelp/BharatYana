"use client";
import Link from "next/link";
import Icon from "@/components/Icon";
import styles from "./Walkthrough.module.css";

export const TOUR_KEY = "ti_tour_done";

const STEPS = [
  {
    icon: "compass",
    title: "Hover over a state",
    touchTitle: "Tap a state",
    body: "Each state shows how many places travellers have shared there.",
  },
  {
    icon: "pin",
    title: "Click it to open",
    body: "You get a close-up map of that state, with every place pinned on it.",
  },
  {
    icon: "lock",
    title: "Now try the Rare filter",
    body: "Rare places are the quiet ones travellers want to protect.",
  },
];

/** Three-step first-visit guide. Steps advance as the visitor does each thing. */
export default function Walkthrough({ step, rareTried, viewer, onSkip, onNext }) {
  const s = STEPS[step];
  if (!s) return null;
  const touch = typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches;
  const last = step === STEPS.length - 1;

  let body = s.body;
  if (last && rareTried) {
    body = viewer.rareUnlocked
      ? "You've already unlocked them, so every rare place is on your map."
      : `They unlock once ${viewer.required} of your recommendations are approved${
          viewer.loggedIn ? ` (you have ${viewer.contributions})` : ""
        }. Until then you only see a rough circle.`;
  }

  return (
    <div className={`${styles.card} ${last ? styles.top : ""}`} role="dialog" aria-label="Quick tour" aria-live="polite">
      <div className={styles.head}>
        <span className={styles.icon}>
          <Icon name={s.icon} size={16} />
        </span>
        <span className={styles.count}>
          {step + 1} of {STEPS.length}
        </span>
        <button type="button" className={styles.skip} onClick={onSkip}>
          {last && rareTried ? "Close" : "Skip tour"}
        </button>
      </div>
      <h3 className={styles.title}>{touch && s.touchTitle ? s.touchTitle : s.title}</h3>
      <p className={styles.body}>{body}</p>
      <div className={styles.foot}>
        <div className={styles.dots} aria-hidden>
          {STEPS.map((_, i) => (
            <span key={i} className={i <= step ? styles.on : undefined} />
          ))}
        </div>
        {last && rareTried ? (
          viewer.rareUnlocked ? (
            <button type="button" className={`btn btn-primary ${styles.cta}`} onClick={onSkip}>
              Got it
            </button>
          ) : (
            <Link href="/recommend" className={`btn btn-primary ${styles.cta}`} onClick={onSkip}>
              Recommend a place
            </Link>
          )
        ) : (
          !last && (
            <button type="button" className={styles.next} onClick={onNext}>
              Next
            </button>
          )
        )}
      </div>
    </div>
  );
}
