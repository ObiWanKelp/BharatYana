import { BRAND, titled } from "@/lib/brand";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { getViewer, canSeeItem } from "@/lib/places/visibility";
import RatingWidget from "@/components/RatingWidget";
import AddRecommendationForm from "@/components/AddRecommendationForm";
import styles from "./page.module.css";
import Breadcrumbs from "@/components/nav/Breadcrumbs";
import { mapSlugFor } from "@/lib/places/mapData";
import Icon from "@/components/Icon";
import ShareButton from "@/components/manage/ShareButton";
import CategoryTag from "@/components/categories/CategoryTag";
import FilterScope, { FilterItem } from "@/components/categories/FilterScope";
import { isPlaceCategory } from "@/lib/places/placeCategories";

export const revalidate = 30;

export async function generateMetadata({ params }) {
  await connectDB();
  const { slug } = await params;
  const place = await Place.findOne({ slug }).lean();
  if (!place) return { title: "Place not found" };
  return {
    title: titled(place.name),
    description: place.description || `Explore ${place.name} on ${BRAND.name}.`,
  };
}

export default async function PlacePage({ params }) {
  await connectDB();
  const { slug } = await params;
  const raw = await Place.findOne({ slug }).lean();
  if (!raw || raw.status !== "approved") notFound();

  const viewer = await getViewer();
  const isLoggedIn = !!viewer.user;
  const approved = (raw.subplaces || []).filter((s) => s.status === "approved");
  const lockedCount = approved.filter((s) => !canSeeItem(s, viewer)).length;

  // Serialize
  const place = {
    ...raw,
    _id: raw._id.toString(),
    subplaces: approved
      .filter((s) => canSeeItem(s, viewer))
      .map((s) => ({
        _id: s._id.toString(),
        name: s.name,
        image: s.image || null,
        description: s.description || null,
        category: s.category || "popular",
        placeCategory: isPlaceCategory(s.placeCategory) ? s.placeCategory : null,
        avgRating: s.avgRating || 0,
        totalRatings: s.totalRatings || 0,
      })),
  };

  return (
    <>
      {/* ── Hero ── */}
      <section className={styles.hero}>
        {place.image ? (
          <Image
            src={place.image}
            alt={place.name}
            fill
            priority
            sizes="100vw"
            className={styles.heroImage}
          />
        ) : (
          <div className={styles.heroPlaceholder}><Icon name="compass" size={34} strokeWidth={1.2} /></div>
        )}
        <div className={styles.heroOverlay} />
        <div className={styles.heroContent}>
          <Breadcrumbs mapSlug={mapSlugFor(place)} trail={[{ label: place.name }]} />
          <h1 className={styles.placeName}>{place.name}</h1>
          {place.description && (
            <p className={styles.placeDesc}>{place.description}</p>
          )}
          <div style={{ marginTop: 16 }}>
            <ShareButton title={`${place.name} on ${BRAND.name}`} text={`Places worth visiting in ${place.name}`} />
          </div>
        </div>
      </section>

      {/* ── Sub-places ── */}
      <section className={styles.subplacesSection}>
        <div className="container">
          <h2 className={styles.sectionTitle}>Places within {place.name}</h2>

          {place.subplaces.length === 0 ? (
            <div className="empty-state">
              <p>
                No approved destinations yet — be the first to recommend one
                below.
              </p>
            </div>
          ) : (
            <FilterScope categories={place.subplaces.map((s) => s.placeCategory)}>
            <div className="grid-cards">
              {place.subplaces.map((sub) => (
                <FilterItem key={sub._id} category={sub.placeCategory}>
                <Link
                  href={`/places/${place.slug}/${sub._id}`}
                  className={styles.subCardLink}
                >
                  <article className={styles.subCard}>
                    <div className={styles.subImageWrap}>
                      {sub.image ? (
                        <Image
                          src={sub.image}
                          alt={sub.name}
                          fill
                          className={styles.subImage}
                        />
                      ) : (
                        <div className={styles.subPlaceholder}><Icon name="pin" size={34} strokeWidth={1.3} /></div>
                      )}
                    </div>

                    <div className={styles.subBody}>
                      <span className={`pill pill-${sub.category}`}>{sub.category}</span>
                      <CategoryTag id={sub.placeCategory} size="sm" />
                      <h3 className={styles.subName}>{sub.name}</h3>
                      {sub.description && (
                        <p className={styles.subDesc}>{sub.description}</p>
                      )}
                      <hr className={styles.divider} />
                      <RatingWidget
                        slug={place.slug}
                        subId={sub._id}
                        initialAvg={sub.avgRating}
                        initialTotal={sub.totalRatings}
                        isLoggedIn={isLoggedIn}
                      />
                    </div>
                  </article>
                </Link>
                </FilterItem>
              ))}
            </div>
            </FilterScope>
          )}

          {lockedCount > 0 && (
            <p className={styles.rareNote}>
              <span className="pill pill-rare">Rare</span>{" "}
              {lockedCount} rare {lockedCount === 1 ? "place is" : "places are"} hidden here. They unlock
              once {viewer.required} of your recommendations are approved
              {viewer.user ? ` (you have ${viewer.contributions})` : ""}.
            </p>
          )}

          {/* ── Inline recommendation form ── */}
          <AddRecommendationForm
            slug={place.slug}
            placeName={place.name}
            isLoggedIn={isLoggedIn}
          />
        </div>
      </section>
    </>
  );
}
