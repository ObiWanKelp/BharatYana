"use client";

import RemovalRequestButton from "@/components/RemovalRequestButton";
import { useState } from "react";
import Image from "next/image";
import styles from "./ImageGallery.module.css";
import Icon from "@/components/Icon";
import PhotoUploader from "@/components/PhotoUploader";
import ReportButton from "@/components/ReportButton";
import Link from "next/link";
import UserAvatar from "@/components/UserAvatar";

export default function ImageGallery({
  images = [],
  name = "",
  isLoggedIn,
  uploadEndpoint,
  // Lets people ask to remove photos they added: { userId, slug, subId, attractionId? }
  owner = null,
}) {
  // Community photos carry an _id and can be reported; the cover image cannot.
  const [current, setCurrent] = useState(0);

  const total = images.length;
  const hasImages = total > 0;

  function prev() {
    if (total <= 1) return;
    setCurrent((c) => (c - 1 + total) % total);
  }

  function next() {
    if (total <= 1) return;
    setCurrent((c) => (c + 1) % total);
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.carousel}>
        {hasImages ? (
          <>
            <div className={styles.imageWrap}>
              <Image
                key={current}
                src={images[current].url}
                alt={`${name} — photo ${current + 1}`}
                fill
                priority={current === 0}
                sizes="(max-width: 840px) 100vw, 780px"
                className={styles.image}
              />
            </div>

            {images[current]?.by && (
              <Link href={`/travellers/${images[current].by._id}`} className={styles.credit}>
                <UserAvatar user={images[current].by} size={22} />
                <span>{images[current].by.name}</span>
              </Link>
            )}

            {uploadEndpoint && images[current]?._id && owner?.userId && images[current]?.by?._id === owner.userId ? (
              <div className={styles.reportSlot}>
                <RemovalRequestButton
                  targetType="photo"
                  slug={owner.slug}
                  subId={owner.subId}
                  attractionId={owner.attractionId}
                  photoId={images[current]._id}
                  tone="dark"
                  label="Remove my photo"
                />
              </div>
            ) : uploadEndpoint && images[current]?._id && (
              <div className={styles.reportSlot}>
                <ReportButton
                  endpoint={uploadEndpoint}
                  targetType="photo"
                  targetId={images[current]._id}
                  isLoggedIn={isLoggedIn}
                  tone="dark"
                />
              </div>
            )}

            {total > 1 && (
              <>
                <button
                  type="button"
                  className={`${styles.arrow} ${styles.arrowPrev}`}
                  onClick={prev}
                  aria-label="Previous photo"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>

                <button
                  type="button"
                  className={`${styles.arrow} ${styles.arrowNext}`}
                  onClick={next}
                  aria-label="Next photo"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>

                <div className={styles.dots}>
                  {images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`${styles.dot} ${
                        i === current ? styles.dotActive : ""
                      }`}
                      onClick={() => setCurrent(i)}
                      aria-label={`Go to photo ${i + 1}`}
                    />
                  ))}
                </div>

                <div className={styles.countBadge}>
                  {current + 1} / {total}
                </div>
              </>
            )}
          </>
        ) : (
          <div className={styles.emptySlide}>
            <span className={styles.emptyIcon}><Icon name="mountain" size={36} strokeWidth={1.3} /></span>
            <span className={styles.emptyText}>No photos yet</span>
          </div>
        )}
      </div>

      {uploadEndpoint && (
        <PhotoUploader endpoint={uploadEndpoint} isLoggedIn={isLoggedIn} placeName={name} />
      )}
    </div>
  );
}
