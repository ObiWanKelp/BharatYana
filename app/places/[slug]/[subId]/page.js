// app/places/[slug]/[subId]/page.js
import ManagePlace from "@/components/manage/ManagePlace";
import ShareButton from "@/components/manage/ShareButton";
import { editInitial } from "@/lib/places/editInitial";
import CategoryTag from "@/components/categories/CategoryTag";
import { isPlaceCategory } from "@/lib/places/placeCategories";
import { BRAND, titled } from "@/lib/brand";
import "@/models/User";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import RatingWidget from "@/components/RatingWidget";
import SubplaceActions from "@/components/SubplaceActions";
import CommentsSection from "@/components/CommentsSection";
import ImageGallery from "@/components/ImageGallery";
import AddAttractionForm from "@/components/AddAttractionForm";
import AttractionCarousel from "@/components/AttractionCarousel";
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
  const { slug, subId } = await params;
  const place = await Place.findOne({ slug, status: "approved" }).lean();
  if (!place) return { title: "Not found" };
  const sub = (place.subplaces || []).find(
    (s) => s._id.toString() === subId && s.status === "approved",
  );
  if (!sub) return { title: "Not found" };
  if (!canSeeItem(sub, await getViewer())) {
    return { title: titled(`A rare place in ${place.name}`) };
  }
  return {
    title: titled(`${sub.name} — ${place.name}`),
    description: sub.description || `Explore ${sub.name} in ${place.name}.`,
  };
}

export default async function SubplacePage({ params }) {
  await connectDB();
  const { slug, subId } = await params;

  const place = await Place.findOne({ slug, status: "approved" })
    .populate("subplaces.comments.user", "name picture")
    .populate("subplaces.attractions.comments.user", "name picture")
    .populate("subplaces.tips.user", "name picture")
    .populate("subplaces.photos.uploadedBy", "name picture")
    .lean();

  if (!place) notFound();

  const raw = (place.subplaces || []).find(
    (s) => s._id.toString() === subId && s.status === "approved",
  );
  if (!raw) notFound();

  const viewer = await getViewer();
  if (!canSeeItem(raw, viewer)) {
    return <RareLocked viewer={viewer} stateName={place.name} stateSlug={slug} />;
  }

  const user = viewer.user;
  const isLoggedIn = !!user;
  const isOwner = !!(user && raw.createdBy && String(raw.createdBy) === String(user.id));

  const here = locationOf(place, raw);
  const nearby = here
    ? await getNearby(viewer, here, {
        excludeIds: [raw._id, ...(raw.attractions || []).map((a) => a._id)],
        limit: 6,
      })
    : null;

  const hasVisited = isLoggedIn
    ? raw.visits?.some((v) => String(v.user) === String(user.id))
    : false;
  const hasFavourited = isLoggedIn
    ? raw.favourites?.some((f) => String(f.user) === String(user.id))
    : false;

  const sub = {
    _id: raw._id.toString(),
    name: raw.name,
    image: raw.image || null,
    description: raw.description || null,
    avgRating: raw.avgRating || 0,
    totalRatings: raw.totalRatings || 0,
    totalVisits: raw.visits?.length || 0,
    totalFavourites: raw.favourites?.length || 0,
    comments: (raw.comments || []).map((c) => serializeComment(c, viewer.user?.id)),
  };

  // Approved attractions ("places to visit") within this subplace.
  const attractions = (raw.attractions || [])
    .filter((a) => a.status === "approved" && canSeeItem(a, viewer))
    .sort((a, b) => b.avgRating - a.avgRating)
    .map((a) => ({
      _id: a._id.toString(),
      name: a.name,
      image: a.image || null,
      description: a.description || null,
      placeCategory: isPlaceCategory(a.placeCategory) ? a.placeCategory : null,
      avgRating: a.avgRating || 0,
      totalRatings: a.totalRatings || 0,
    }));

  // Prepare images array — structured for future multi-photo support
  // Shape: { url: string, uploadedBy?: string, createdAt?: string }
  // Cover image first, then community photos (newest first).
  const images = [
    ...(sub.image ? [{ url: sub.image }] : []),
    ...(raw.photos || [])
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
            focus={String(sub._id)}
            trail={[{ label: place.name, href: `/places/${slug}` }, { label: sub.name }]}
          />
          <h1 className={styles.heroTitle}>{sub.name}</h1>
          {isPlaceCategory(raw.placeCategory) && (
            <p className={styles.heroTag}>
              <CategoryTag id={raw.placeCategory} />
            </p>
          )}
          {sub.description && (
            <p className={styles.heroDesc}>{sub.description}</p>
          )}
          <div className={styles.heroTools}>
            <ShareButton title={`${sub.name}, ${place.name}`} text={`${sub.name} in ${place.name} on ${BRAND.name}`} />
            {(isOwner || viewer.isAdmin) && (
              <ManagePlace
                endpoint={`/api/places/${slug}/subplaces/${sub._id}`}
                initial={editInitial(raw)}
                isAdmin={viewer.isAdmin}
                isOwner={isOwner}
                parentHref={`/places/${slug}`}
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
              name={sub.name}
              isLoggedIn={isLoggedIn}
              uploadEndpoint={`/api/places/${slug}/subplaces/${sub._id}/photos`}
              owner={user ? { userId: String(user.id), isAdmin: viewer.isAdmin } : null}
            />
          </section>

          {/* ── Stats strip ── */}
          <div className={styles.statsStrip}>
            <div className={styles.statItem}>
              <span className={styles.statEmoji}><Icon name="star" size={22} /></span>
              <div className={styles.statInfo}>
                <span className={styles.statBig}>
                  {sub.avgRating > 0 ? sub.avgRating.toFixed(1) : "—"}
                </span>
                <span className={styles.statSub}>
                  {sub.totalRatings} rating{sub.totalRatings !== 1 ? "s" : ""}
                </span>
              </div>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <span className={styles.statEmoji}><Icon name="heart" size={22} /></span>
              <div className={styles.statInfo}>
                <span className={styles.statBig}>{sub.totalFavourites}</span>
                <span className={styles.statSub}>saved</span>
              </div>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <span className={styles.statEmoji}><Icon name="visited" size={22} /></span>
              <div className={styles.statInfo}>
                <span className={styles.statBig}>{sub.totalVisits}</span>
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
                  subId={sub._id}
                  initialAvg={sub.avgRating}
                  initialTotal={sub.totalRatings}
                  isLoggedIn={isLoggedIn}
                />
              </div>
              <div className={styles.actionDivider} />
              <div className={styles.actionsBlock}>
                <p className={styles.blockLabel}>Your lists</p>
                <SubplaceActions
                  slug={slug}
                  subId={sub._id}
                  initialVisited={hasVisited}
                  initialFavourited={hasFavourited}
                  initialVisits={sub.totalVisits}
                  initialFavourites={sub.totalFavourites}
                  isLoggedIn={isLoggedIn}
                />
              </div>
            </div>
          </div>

          {/* ── Places to Visit (attractions) ── */}
          {raw.placeType === "spot" ? (
            <TipsSection
              endpoint={`/api/places/${slug}/subplaces/${sub._id}/tips`}
              placeName={sub.name}
              initialTips={serializeTips(raw)}
              isLoggedIn={isLoggedIn}
              currentUserId={user?.id || null}
              isAdmin={viewer.isAdmin}
            />
          ) : (
            <section className={styles.attractionsSection}>
              <h2 className={styles.attractionsTitle}>
                Places to Visit in {sub.name}
              </h2>

              {attractions.length === 0 ? (
                <div className="empty-state">
                  <h3>No places to visit yet</h3>
                  <p>
                    Know an amazing spot in {sub.name}? Recommend it below and
                    help future travellers discover it.
                  </p>
                </div>
              ) : (
                <AttractionCarousel
                  attractions={attractions}
                  slug={slug}
                  subId={sub._id}
                />
              )}

              <AddAttractionForm
                slug={slug}
                subId={sub._id}
                subplaceName={sub.name}
                isLoggedIn={isLoggedIn}
              />
            </section>
          )}

          {/* ── Comments ── */}
          <NearbySection data={nearby} placeName={sub.name} />

          <div className={styles.commentsSection}>
            <CommentsSection
              slug={slug}
              subId={sub._id}
              initialComments={sub.comments}
              isLoggedIn={isLoggedIn}
              currentUserId={user?.id || null}
              currentUserName={user?.name || null}
              isAdmin={viewer.isAdmin}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
