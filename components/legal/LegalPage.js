import Link from "next/link";
import styles from "./LegalPage.module.css";

export const LEGAL_UPDATED = "16 December 2026";

/** Contact address shown on the policy pages. Set CONTACT_EMAIL in Vercel. */
export function contactEmail() {
  return process.env.CONTACT_EMAIL || process.env.GMAIL_USER || null;
}

export function Contact() {
  const email = contactEmail();
  return email ? (
    <a href={`mailto:${email}`}>{email}</a>
  ) : (
    <>us with the Report button on any page</>
  );
}

const PAGES = [
  { href: "/terms", label: "Terms of use" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/guidelines", label: "Community guidelines" },
];

export default function LegalPage({ title, intro, current, children }) {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>{title}</h1>
        <p className={styles.intro}>{intro}</p>
        <p className={styles.updated}>Last updated {LEGAL_UPDATED}</p>
      </header>
      <div className={styles.layout}>
        <nav className={styles.nav} aria-label="Policies">
          {PAGES.map((p) => (
            <Link key={p.href} href={p.href} aria-current={p.href === current ? "page" : undefined}>
              {p.label}
            </Link>
          ))}
        </nav>
        <article className={styles.body}>{children}</article>
      </div>
    </div>
  );
}
