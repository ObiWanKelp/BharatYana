import { BRAND, titled } from "@/lib/brand";
import CategoryTag from "@/components/categories/CategoryTag";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getViewer } from "@/lib/places/visibility";
import ReportButton from "@/components/ReportButton";
import { getTravellerProfile } from "@/lib/places/profile";
import MiniIndiaMap from "@/components/map/MiniIndiaMap";
import Badges from "@/components/Badges";
import Icon from "@/components/Icon";
import ShareButton from "@/components/manage/ShareButton";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  await connectDB();
  const p = await getTravellerProfile(id, await getViewer());
  return { title: p ? titled(`${p.name} — Traveller`) : "Traveller not found" };
}

export default async function TravellerPage({ params }) {
  const { id } = await params;
  await connectDB();
  const viewer = await getViewer();
  const p = await getTravellerProfile(id, viewer);
  if (!p) notFound();
  const isMe = viewer.user?.id === p.id;
  const earned = p.badges.filter((b) => b.earned).length;

  return (
    <div className={styles.page}>
      <section className={styles.top}>
        <div className={styles.who}>
          <div className={styles.avatarCol}>
            <div className={styles.avatar}>
              {p.picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.picture} alt="" referrerPolicy="no-referrer" />
              ) : (
                p.name.slice(0, 1).toUpperCase()
              )}
            </div>
            {isMe ? (
              <Link href="/account" className={styles.editPic}>
                {p.picture ? "Change picture" : "Add picture"}
              </Link>
            ) : (
              p.picture && (
                <ReportButton targetType="avatar" targetId={p.id} isLoggedIn={Boolean(viewer.user)} />
              )
            )}
          </div>
          <div>
            <h1 className={styles.name}>{p.name}</h1>
            {p.joined && (
              <p className={styles.joined}>
                {isMe ? "Your public profile. " : ""}Exploring India since{" "}
                {new Date(p.joined).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              </p>
            )}
            <div className={styles.share}>
              <ShareButton title={`${p.name} on ${BRAND.name}`} text={`${p.name}'s travels across India`} label="Share profile" />
            </div>
          </div>
        </div>
        <dl className={styles.stats}>
          <div><dt>{p.stats.states}</dt><dd>states &amp; UTs</dd></div>
          <div><dt>{p.stats.contributions}</dt><dd>places shared</dd></div>
          <div><dt>{p.stats.tips}</dt><dd>tips</dd></div>
          <div><dt>{p.stats.photos}</dt><dd>photos</dd></div>
          <div><dt>{earned}</dt><dd>badges</dd></div>
        </dl>
      </section>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2 className={styles.h2}>India map</h2>
          <p className={styles.muted}>
            {p.stats.states === 0
              ? isMe
                ? "Mark places as visited or recommend one, and your map starts filling in."
                : "No states yet."
              : `${p.stats.states} of 36 states and union territories.`}
          </p>
          <MiniIndiaMap visited={p.visitedStates} />
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>Badges</h2>
          <Badges badges={p.badges} />
        </section>
      </div>

      <section className={styles.card}>
        <h2 className={styles.h2}>Places shared</h2>
        {p.contributions.length === 0 ? (
          <p className={styles.muted}>
            {isMe ? (
              <>Nothing approved yet. <Link href="/recommend">Recommend a place</Link> you know.</>
            ) : (
              "Nothing shared yet."
            )}
          </p>
        ) : (
          <ul className={styles.places}>
            {p.contributions.map((c) => (
              <li key={c.id}>
                <Link href={c.href} className={styles.place}>
                  <span className={`pill pill-${c.category}`}>{c.category}</span>
                  <CategoryTag id={c.placeCategory} size="sm" />
                  <strong>{c.name}</strong>
                  <span className={styles.muted}>
                    <Icon name="pin" size={13} /> {c.cityName ? `${c.cityName}, ` : ""}{c.stateName}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
