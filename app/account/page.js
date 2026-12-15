import { BRAND, titled } from "@/lib/brand";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/getCurrentUser";
import LogoutButton from "@/components/LogoutButton";
import styles from "./page.module.css";
import { connectDB } from "@/lib/db";
import { getAccountDashboard } from "@/lib/account";
import Icon from "@/components/Icon";
import User from "@/models/User";
import ProfilePictureEditor from "@/components/account/ProfilePictureEditor";
import { VerifyEmailNotice, LogoutEverywhere } from "@/components/account/AccountSecurity";

export const metadata = { title: titled("My Account") };

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  await connectDB();
  const dashboard = await getAccountDashboard(user);
  const me = await User.findById(user.id).select("picture emailVerified").lean();

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          {me?.emailVerified === false && <VerifyEmailNotice email={user.email} />}
          <ProfilePictureEditor name={user.name} initialPicture={me?.picture || null} />
          <h1>{user.name || "—"}</h1>
          <p>{user.email}</p>
          <span
            className={`${styles.roleBadge} ${
              user.role === "admin"
                ? styles.roleBadgeAdmin
                : styles.roleBadgeUser
            }`}
          >
            {user.role || "user"}
          </span>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}>
            <Link href={`/travellers/${user.id}`} className="btn btn-secondary">
              View your traveller profile
            </Link>
            <Link href="/recommend" className="btn btn-primary">
              Recommend a place
            </Link>
          </div>
        </div>

        <div className={styles.activitySection}>
          <h2>Activity</h2>
          <div className={styles.activityGrid}>
            <div className={styles.activityCard}>
              <span><Icon name="heart" size={20} /></span>
              <strong>{dashboard.activity.saved}</strong>
              <small>Saved</small>
            </div>
            <div className={styles.activityCard}>
              <span><Icon name="visited" size={20} /></span>
              <strong>{dashboard.activity.visited}</strong>
              <small>Visited</small>
            </div>
            <div className={styles.activityCard}>
              <span><Icon name="star" size={20} /></span>
              <strong>{dashboard.activity.ratings}</strong>
              <small>Ratings</small>
            </div>
            <div className={styles.activityCard}>
              <span><Icon name="note" size={20} /></span>
              <strong>{dashboard.activity.recommendations}</strong>
              <small>Recommendations</small>
            </div>
            <div className={styles.activityCard}>
              <span><Icon name="comment" size={20} /></span>
              <strong>{dashboard.activity.comments}</strong>
              <small>Comments</small>
            </div>
          </div>
        </div>

        <div className={styles.placeholderSection}>
          <h2>My Recommendations</h2>

          {dashboard.recommendations.length === 0 ? (
            <p>You haven't submitted any recommendations yet.</p>
          ) : (
            <div className={styles.list}>
              {dashboard.recommendations.map((rec) => (
                <Link
                  key={rec.attractionId ?? rec.subplaceId}
                  href={
                    rec.attractionId
                      ? `/places/${rec.placeSlug}/${rec.subplaceId}/${rec.attractionId}`
                      : `/places/${rec.placeSlug}/${rec.subplaceId}`
                  }
                  className={styles.listItem}
                >
                  <div>
                    <h3>{rec.name}</h3>
                    <p>
                      {rec.attractionId
                        ? `${rec.cityName} · ${rec.place}`
                        : rec.place}
                    </p>
                  </div>

                  <span
                    className={`${styles.statusBadge} ${
                      rec.status === "approved"
                        ? styles.approved
                        : rec.status === "pending"
                          ? styles.pending
                          : styles.rejected
                    }`}
                  >
                    {rec.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className={styles.placeholderSection}>
          <h2>Saved Places</h2>
          {dashboard.savedPlaces.length === 0 ? (
            <p>You haven't saved any places yet.</p>
          ) : (
            <div className={styles.list}>
              {dashboard.savedPlaces.map((place) => (
                <Link
                  key={place.attractionId ?? place.subplaceId}
                  href={
                    place.attractionId
                      ? `/places/${place.placeSlug}/${place.subplaceId}/${place.attractionId}`
                      : `/places/${place.placeSlug}/${place.subplaceId}`
                  }
                  className={styles.listItem}
                >
                  <div>
                    <h3>{place.name}</h3>
                    <p>
                      {place.attractionId
                        ? `${place.cityName} · ${place.place}`
                        : place.place}
                    </p>
                  </div>
                  <span className={styles.statusBadge}>
                    ★ {place.avgRating?.toFixed(1) ?? "—"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className={styles.placeholderSection}>
          <h2>Visited Places</h2>
          {dashboard.visitedPlaces.length === 0 ? (
            <p>You haven't marked any places as visited yet.</p>
          ) : (
            <div className={styles.list}>
              {dashboard.visitedPlaces.map((place) => (
                <Link
                  key={place.attractionId ?? place.subplaceId}
                  href={
                    place.attractionId
                      ? `/places/${place.placeSlug}/${place.subplaceId}/${place.attractionId}`
                      : `/places/${place.placeSlug}/${place.subplaceId}`
                  }
                  className={styles.listItem}
                >
                  <div>
                    <h3>{place.name}</h3>
                    <p>
                      {place.attractionId
                        ? `${place.cityName} · ${place.place}`
                        : place.place}
                    </p>
                  </div>
                  <span className={`${styles.statusBadge} ${styles.approved}`}>
                    Visited
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className={styles.placeholderSection}>
          <h2>My Ratings</h2>
          {dashboard.ratings.length === 0 ? (
            <p>You haven't rated any places yet.</p>
          ) : (
            <div className={styles.list}>
              {dashboard.ratings.map((rating) => (
                <Link
                  key={rating.attractionId ?? rating.subplaceId}
                  href={
                    rating.attractionId
                      ? `/places/${rating.placeSlug}/${rating.subplaceId}/${rating.attractionId}`
                      : `/places/${rating.placeSlug}/${rating.subplaceId}`
                  }
                  className={styles.listItem}
                >
                  <div>
                    <h3>{rating.name}</h3>
                    <p>
                      {rating.attractionId
                        ? `${rating.cityName} · ${rating.place}`
                        : rating.place}
                    </p>
                  </div>
                  <span className={styles.statusBadge}>
                    {"★".repeat(rating.stars)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className={styles.placeholderSection}>
          <h2>Recent Comments</h2>
          {dashboard.comments.length === 0 ? (
            <p>You haven't posted any comments yet.</p>
          ) : (
            <div className={styles.list}>
              {dashboard.comments.map((comment, index) => (
                <Link
                  key={`${comment.attractionId ?? comment.subplaceId}-${index}`}
                  href={
                    comment.attractionId
                      ? `/places/${comment.placeSlug}/${comment.subplaceId}/${comment.attractionId}`
                      : `/places/${comment.placeSlug}/${comment.subplaceId}`
                  }
                  className={styles.listItem}
                >
                  <div>
                    <h3>{comment.name}</h3>
                    <p>
                      {comment.attractionId
                        ? `${comment.cityName} · ${comment.place}`
                        : comment.place}
                    </p>
                    <p>“{comment.text}”</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className={styles.actions}>
          {user.role === "admin" && (
            <Link href="/admin" className="btn btn-secondary">
              Admin Panel
            </Link>
          )}
          <LogoutButton />
        </div>

        <div style={{ marginTop: 20 }}>
          <LogoutEverywhere />
        </div>
      </div>
    </div>
  );
}
