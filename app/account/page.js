import { titled } from "@/lib/brand";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/getCurrentUser";
import LogoutButton from "@/components/LogoutButton";
import styles from "./page.module.css";
import { connectDB } from "@/lib/db";
import { getAccountDashboard } from "@/lib/account";
import User from "@/models/User";
import ProfilePictureEditor from "@/components/account/ProfilePictureEditor";
import { VerifyEmailNotice, LogoutEverywhere } from "@/components/account/AccountSecurity";
import DeleteAccount from "@/components/account/DeleteAccount";
import ManagePlace from "@/components/manage/ManagePlace";

export const metadata = { title: titled("My account") };
export const dynamic = "force-dynamic";

const hrefOf = (r) =>
  r.attractionId ? `/places/${r.placeSlug}/${r.subplaceId}/${r.attractionId}` : `/places/${r.placeSlug}/${r.subplaceId}`;
const whereOf = (r) => (r.attractionId ? `${r.cityName}, ${r.place}` : r.place);
const STATUS_LABEL = { approved: "Live", pending: "In review", rejected: "Removed" };

function Section({ title, count, empty, children }) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h2>{title}</h2>
        {count > 0 && <span className={styles.count}>{count}</span>}
      </div>
      {count === 0 ? <p className={styles.empty}>{empty}</p> : <ul className={styles.list}>{children}</ul>}
    </section>
  );
}

function Row({ item, right, quote, tools }) {
  const live = item.status === undefined || item.status === "approved";
  const inner = (
    <>
      <div className={styles.rowText}>
        <strong>{item.name}</strong>
        <span>{whereOf(item)}</span>
        {quote && <q>{quote}</q>}
      </div>
      {right}
    </>
  );
  return (
    <li className={tools ? styles.withTools : undefined}>
      {live ? (
        <Link href={hrefOf(item)} className={styles.row}>{inner}</Link>
      ) : (
        <div className={`${styles.row} ${styles.rowStatic}`}>{inner}</div>
      )}
      {tools}
    </li>
  );
}

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  await connectDB();
  const dashboard = await getAccountDashboard(user);
  const me = await User.findById(user.id).select("+password picture emailVerified createdAt").lean();
  const a = dashboard.activity;
  const stats = [
    { n: a.recommendations, label: "Recommended" },
    { n: a.saved, label: "Saved" },
    { n: a.visited, label: "Visited" },
    { n: a.ratings, label: "Ratings" },
    { n: a.comments, label: "Comments" },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <ProfilePictureEditor name={user.name} initialPicture={me?.picture || null} tone="dark" />
          <div className={styles.heroText}>
            <h1>{user.name || "Traveller"}</h1>
            <p>
              {user.email}
              {user.role === "admin" && <span className={styles.adminPill}>Admin</span>}
            </p>
            {me?.createdAt && (
              <p className={styles.since}>
                Member since {new Date(me.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </p>
            )}
          </div>
          <div className={styles.heroActions}>
            <Link href={`/travellers/${user.id}`} className={`btn ${styles.btnLight}`}>
              View public profile
            </Link>
            <Link href="/recommend" className={`btn ${styles.btnAccent}`}>
              Recommend a place
            </Link>
          </div>
        </div>
        <dl className={styles.stats}>
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.n}</dt>
              <dd>{s.label}</dd>
            </div>
          ))}
        </dl>
      </header>

      {me?.emailVerified === false && (
        <div className={styles.narrow}>
          <VerifyEmailNotice email={user.email} />
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.main}>
          <Section title="My recommendations" count={dashboard.recommendations.length} empty="You haven't recommended any places yet.">
            {dashboard.recommendations.map((r) => (
              <Row
                key={r.attractionId ?? r.subplaceId}
                item={r}
                right={<span className={`${styles.status} ${styles[r.status]}`}>{STATUS_LABEL[r.status] || r.status}</span>}
                tools={
                  r.status !== "rejected" && (
                    <ManagePlace
                      endpoint={`/api/places/${r.placeSlug}/subplaces/${r.subplaceId}${r.attractionId ? `/attractions/${r.attractionId}` : ""}`}
                      initial={r.initial}
                      isOwner
                      isAttraction={Boolean(r.attractionId)}
                      parentHref="/account"
                      tone="light"
                      stay
                      showWho={false}
                      buttonLabel="Edit or delete"
                    />
                  )
                }
              />
            ))}
          </Section>
          <Section title="Saved" count={dashboard.savedPlaces.length} empty="Places you save show up here.">
            {dashboard.savedPlaces.map((p) => (
              <Row key={p.attractionId ?? p.subplaceId} item={p} right={<span className={styles.meta}>★ {p.avgRating ? p.avgRating.toFixed(1) : "—"}</span>} />
            ))}
          </Section>
          <Section title="Visited" count={dashboard.visitedPlaces.length} empty="Mark places as visited to keep a list here.">
            {dashboard.visitedPlaces.map((p) => (
              <Row key={p.attractionId ?? p.subplaceId} item={p} />
            ))}
          </Section>
          <Section title="My ratings" count={dashboard.ratings.length} empty="You haven't rated any places yet.">
            {dashboard.ratings.map((r) => (
              <Row key={r.attractionId ?? r.subplaceId} item={r} right={<span className={styles.stars} aria-label={`${r.stars} stars`}>{"★".repeat(r.stars)}</span>} />
            ))}
          </Section>
          <Section title="Recent comments" count={dashboard.comments.length} empty="Your comments on places show up here.">
            {dashboard.comments.map((c, i) => (
              <Row key={`${c.attractionId ?? c.subplaceId}-${i}`} item={c} quote={c.text} />
            ))}
          </Section>
        </div>

        <aside className={styles.side}>
          <section className={styles.panel}>
            <h2>Account</h2>
            <div className={styles.panelActions}>
              {user.role === "admin" && (
                <Link href="/admin" className="btn btn-ghost">Admin panel</Link>
              )}
              <LogoutButton className="btn btn-ghost" />
            </div>
            <LogoutEverywhere />
            <DeleteAccount needsPassword={Boolean(me?.password)} />
          </section>
          <p className={styles.legal}>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/guidelines">Community guidelines</Link>
          </p>
        </aside>
      </div>
    </div>
  );
}
