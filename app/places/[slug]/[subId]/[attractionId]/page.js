// app/places/[slug]/[subId]/[attractionId]/page.js
import ManagePlace from "@/components/manage/ManagePlace";
import ShareButton from "@/components/manage/ShareButton";
import { editInitial } from "@/lib/places/editInitial";
import CategoryTag from "@/components/categories/CategoryTag";
import { isPlaceCategory } from "@/lib/places/placeCategories";
import { BRAND, titled } from "@/lib/brand";
import "@/models/User";
import { notFound } from "next/navigation";
import Link from "next/link";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import RatingWidget from "@/components/RatingWidget";
import SubplaceActions from "@/components/SubplaceActions";
import CommentsSection from "@/components/CommentsSection";
import ImageGallery from "@/components/ImageGallery";
import RareLocked from "@/components/rare/RareLocked";
import { getViewer, canSeeItem, serializeTips } from "@/lib/places/visibility";
import TipsSection from "@/components/TipsSection";
import styles from "./page.module.css";
import Breadcrumbs from "@/components/nav/Breadcrumbs";
import { mapSlugFor, getNearby, locationOf } from "@/lib/places/mapData";
import NearbySection from "@/components/nearby/NearbySection";
import { serializeComment } from "@/lib/places/comments";
import Icon from "@/components/Icon";

export const revalidate = 0;

export async function generateMetadata({ params }) {
  await connectDB();
  const { slug, subId, attractionId } = await params;
  const place = await Place.findOne({ slug, status: "approved" }).lean();
  if (!place) return { title: "Not found" };
  const sub = (place.subplaces || []).find(
    (s) => s._id.toString() === subId && s.status === "approved",
  );
  if (!sub) return { title: "Not found" };
  const attraction = (sub.attractions || []).find(
    (a) => a._id.toString() === attractionId && a.status === "approved",
  );
  if (!attraction) return { title: "Not found" };
  const viewer = await getViewer();
  if (!canSeeItem(sub, viewer) || !canSeeItem(attraction, viewer)) {
    return { title: titled(`A rare place in ${place.name}`) };
  }
  return {
    title: titled(`${attraction.name} — ${sub.name} — ${place.name}`),
    description:
      attraction.description ||
      `Explore ${attraction.name} in ${sub.name}, ${place.name}.`,
  };
}

export default async function AttractionPage({ params }) {
  await connectDB();
  const { slug, subId, attractionId } = await params;

  const place = await Place.findOne({ slug, status: "approved" })
    .populate("subplaces.attractions.comments.user", "name picture")
    .populate("subplaces.attractions.tips.user", "name picture")
    .populate("subplaces.attractions.photos.uploadedBy", "name picture")
    .lean();

  if (!place) notFound();

  const subRaw = (place.subplaces || []).find(
    (s) => s._id.toString() === subId && s.status === "approved",
  );
  if (!subRaw) notFound();

  const attractionRaw = (subRaw.attractions || []).find(
    (a) => a._id.toString() === attractionId && a.status === "approved",
  );
  if (!attractionRaw) notFound();

  const viewer = await getViewer();
  if (!canSeeItem(subRaw, viewer) || !canSeeItem(attractionRaw, viewer)) {
    return <RareLocked viewer={viewer} stateName={place.name} stateSlug={slug} />;
  }

  const user = viewer.user;
  const isOwner = !!(user && attractionRaw.createdBy && String(attractionRaw.createdBy) === String(user.id));
  const isLoggedIn = !!user;

  const here = locationOf(place, subRaw, attractionRaw);
  const nearby = here ? await getNearby(viewer, here, { excludeIds: [attractionRaw._id], limit: 6 }) : null;

  const hasVisited = isLoggedIn
    ? attractionRaw.visits?.some((v) => String(v.user) === String(user.id))
    : false;
  const hasFavourited = isLoggedIn
    ? attractionRaw.favourites?.some((f) => String(f.user) === String(user.id))
    : false;

  const attraction = {
    _id: attractionRaw._id.toString(),
    name: attractionRaw.name,
    image: attractionRaw.image || null,
    description: attractionRaw.description || null,
    avgRating: attractionRaw.avgRating || 0,
    totalRatings: attractionRaw.totalRatings || 0,
    totalVisits: attractionRaw.visits?.length || 0,
    totalFavourites: attractionRaw.favourites?.length || 0,
    comments: (attractionRaw.comments || []).map((c) => serializeComment(c, viewer.user?.id)),
  };

  // Prepare images array — structured for future multi-photo support
  // Cover image first, then community photos (newest first).
  const images = [
    ...(attraction.image ? [{ url: attraction.image }] : []),
    ...(attractionRaw.photos || [])
      .filter((p) => p.status !== "pending")
      .reverse()
      .map((p) => ({
        url: p.url,
        _id: p._id.toString(),
        by: p.uploadedBy?._id
          ? { _id: p.uploadedBy._id.toString(), name: p.uploadedBy.name, picture: p.uploadedBy.picture || null }
          : null,
      })),
  ];

  return (
    <div className={styles.page}>
      {/* ── Compact Hero ── */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <Breadcrumbs
            mapSlug={mapSlugFor(place)}
            focus={String(attraction._id)}
            trail={[
              { label: place.name, href: `/places/${slug}` },
              { label: subRaw.name, href: `/places/${slug}/${subId}` },
              { label: attraction.name },
            ]}
          />
          <h1 className={styles.heroTitle}>{attraction.name}</h1>
          {isPlaceCategory(attractionRaw.placeCategory) && (
            <p className={styles.heroTag}>
              <CategoryTag id={attractionRaw.placeCategory} />
            </p>
          )}
          {attraction.description && (
            <p className={styles.heroDesc}>{attraction.description}</p>
          )}
          <div className={styles.heroTools}>
            <ShareButton title={`${attraction.name}, ${subRaw.name}`} text={`${attraction.name} in ${subRaw.name} on ${BRAND.name}`} />
            {(isOwner || viewer.isAdmin) && (
              <ManagePlace
                endpoint={`/api/places/${slug}/subplaces/${subId}/attractions/${attraction._id}`}
                initial={editInitial(attractionRaw)}
                isAdmin={viewer.isAdmin}
                isOwner={isOwner}
                isAttraction
                parentHref={`/places/${slug}/${subId}`}
              />
            )}
          </div>
        </div>
      </section>

      {/* ── Main content ── */}
      <div className={styles.main}>
        <div className={styles.container}>
          {/* ── Gallery ── */}
          <section className={styles.gallerySection}>
            <ImageGallery
              images={images}
              name={attraction.name}
              isLoggedIn={isLoggedIn}
              uploadEndpoint={`/api/places/${slug}/subplaces/${subId}/attractions/${attraction._id}/photos`}
              owner={user ? { userId: String(user.id), isAdmin: viewer.isAdmin } : null}
            />
          </section>

          {/* ── Stats strip ── */}
          <div className={styles.statsStrip}>
            <div className={styles.statItem}>
              <span className={styles.statEmoji}><Icon name="star" size={22} /></span>
              <div className={styles.statInfo}>
                <span className={styles.statBig}>
                  {attraction.avgRating > 0
                    ? attraction.avgRating.toFixed(1)
                    : "—"}
                </span>
                <span className={styles.statSub}>
                  {attraction.totalRatings} rating
                  {attraction.totalRatings !== 1 ? "s" : ""}
                </span>
              </div>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <span className={styles.statEmoji}><Icon name="heart" size={22} /></span>
              <div className={styles.statInfo}>
                <span className={styles.statBig}>
                  {attraction.totalFavourites}
                </span>
                <span className={styles.statSub}>saved</span>
              </div>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <span className={styles.statEmoji}><Icon name="visited" size={22} /></span>
              <div className={styles.statInfo}>
                <span className={styles.statBig}>{attraction.totalVisits}</span>
                <span className={styles.statSub}>visited</span>
              </div>
            </div>
          </div>

          {/* ── Action card ── */}
          <div className={styles.actionCard}>
            <div className={styles.actionCardInner}>
              <div className={styles.ratingBlock}>
                <p className={styles.blockLabel}>Rate this place</p>
                <RatingWidget
                  slug={slug}
                  subId={subRaw._id.toString()}
                  attractionId={attraction._id}
                  initialAvg={attraction.avgRating}
                  initialTotal={attraction.totalRatings}
                  isLoggedIn={isLoggedIn}
                />
              </div>
              <div className={styles.actionDivider} />
              <div className={styles.actionsBlock}>
                <p className={styles.blockLabel}>Your lists</p>
                <SubplaceActions
                  slug={slug}
                  subId={subRaw._id.toString()}
                  attractionId={attraction._id}
                  initialVisited={hasVisited}
                  initialFavourited={hasFavourited}
                  initialVisits={attraction.totalVisits}
                  initialFavourites={attraction.totalFavourites}
                  isLoggedIn={isLoggedIn}
                />
              </div>
            </div>
          </div>

          {/* ── Comments ── */}
          <TipsSection
            endpoint={`/api/places/${slug}/subplaces/${subId}/attractions/${attraction._id}/tips`}
            placeName={attraction.name}
            initialTips={serializeTips(attractionRaw)}
            isLoggedIn={isLoggedIn}
            currentUserId={user?.id || null}
            isAdmin={viewer.isAdmin}
          />

          <NearbySection data={nearby} placeName={attractionRaw.name} />

          <div className={styles.commentsSection}>
            <CommentsSection
              isAdmin={viewer.isAdmin}
              slug={slug}
              subId={subRaw._id.toString()}
              attractionId={attraction._id}
              initialComments={attraction.comments}
              isLoggedIn={isLoggedIn}
              currentUserId={user?.id || null}
              currentUserName={user?.name || null}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
