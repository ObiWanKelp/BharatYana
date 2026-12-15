// Shown instead of a rare place's page when the viewer hasn't unlocked rare
// places. Renders nothing about the place itself.
import Link from "next/link";
import styles from "./RareLocked.module.css";

export default function RareLocked({ viewer, stateName, stateSlug }) {
  const loggedIn = Boolean(viewer?.user);
  const have = viewer?.contributions ?? 0;
  const need = viewer?.required ?? 3;

  return (
    <section className={styles.wrap}>
      <div className={styles.card}>
        <span className={styles.badge}>Rare place</span>
        <h1 className={styles.title}>This one is for contributors</h1>
        <p className={styles.text}>
          Rare places are fragile and lightly visited, so their names and exact
          locations are shared only with people who give back to the community.
          {stateName ? ` This one is somewhere in ${stateName}.` : ""}
        </p>
        <div className={styles.progress} aria-label={`${have} of ${need} contributions`}>
          {Array.from({ length: need }).map((_, i) => (
            <span key={i} className={i < have ? styles.dotOn : styles.dot} />
          ))}
        </div>
        <p className={styles.hint}>
          {loggedIn
            ? `You have ${have} of ${need} approved contributions. Recommend places you've been to, and once an admin approves ${need}, rare places unlock.`
            : `Sign in and get ${need} recommendations approved to unlock rare places.`}
        </p>
        <div className={styles.actions}>
          {loggedIn ? (
            <Link href={stateSlug ? `/places/${stateSlug}` : "/"} className="btn btn-primary">
              Recommend a place
            </Link>
          ) : (
            <Link href="/login" className="btn btn-primary">
              Sign in
            </Link>
          )}
          <Link href="/" className="btn btn-ghost">
            Back to the map
          </Link>
        </div>
      </div>
    </section>
  );
}
