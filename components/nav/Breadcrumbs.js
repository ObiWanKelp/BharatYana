import Link from "next/link";
import Icon from "@/components/Icon";
import styles from "./Breadcrumbs.module.css";

/**
 * Trail like "India / Rajasthan / Udaipur / City Palace" plus a "Back to map"
 * link that reopens the state explorer (`/?state=<mapSlug>`).
 * `tone="dark"` is for text over a photo or dark hero.
 */
export default function Breadcrumbs({ trail, mapSlug, focus, tone = "dark" }) {
  const mapHref = mapSlug ? `/?state=${mapSlug}${focus ? `&focus=${encodeURIComponent(focus)}` : ""}` : "/";
  return (
    <nav className={`${styles.wrap} ${styles[tone]}`} aria-label="Breadcrumb">
      <Link href={mapHref} className={styles.back}>
        <Icon name="pin" size={14} />
        Back to map
      </Link>
      <ol className={styles.trail}>
        <li>
          <Link href="/">India</Link>
        </li>
        {trail.map((c, i) => (
          <li key={i}>
            <span className={styles.sep} aria-hidden>
              /
            </span>
            {c.href && i < trail.length - 1 ? (
              <Link href={c.href}>{c.label}</Link>
            ) : (
              <span aria-current={i === trail.length - 1 ? "page" : undefined}>{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
