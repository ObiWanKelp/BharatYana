"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import styles from "./AttractionCarousel.module.css";
import Icon from "@/components/Icon";
import CategoryTag from "@/components/categories/CategoryTag";
import TypeFilter, { countCategories } from "@/components/categories/TypeFilter";
import { placeCategory } from "@/lib/places/placeCategories";

export default function AttractionCarousel({ attractions: all = [], slug, subId }) {
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [type, setType] = useState("all");
  const counts = useMemo(() => countCategories(all), [all]);
  const attractions = useMemo(
    () => (type === "all" ? all : all.filter((a) => a.placeCategory === type)),
    [all, type],
  );
  const pickType = (t) => {
    setType(t);
    setCurrent(0);
  };

  if (!all.length) return null;

  const filterBar = Object.keys(counts).length > 0 && (
    <div className={styles.filterBar}>
      <TypeFilter value={type} onChange={pickType} counts={counts} />
    </div>
  );

  if (!attractions.length) {
    return (
      <>
        {filterBar}
        <p className={styles.filterEmpty}>No {placeCategory(type)?.label.toLowerCase() || "matching"} places here yet.</p>
      </>
    );
  }

  function change(dir) {
    if (animating) return;

    setAnimating(true);

    setTimeout(() => {
      setCurrent((i) => (i + dir + attractions.length) % attractions.length);

      setTimeout(() => {
        setAnimating(false);
      }, 20);
    }, 180);
  }

  const prev = () => change(-1);
  const next = () => change(1);

  const currentCard = attractions[current];
  const leftCard =
    attractions[(current - 1 + attractions.length) % attractions.length];
  const rightCard = attractions[(current + 1) % attractions.length];

  function PreviewCard({ card, side }) {
    return (
      <Link
        href={`/places/${slug}/${subId}/${card._id}`}
        className={`${styles.preview} ${styles[side]}`}
      >
        {card.image ? (
          <Image
            src={card.image}
            alt={card.name}
            fill
            className={styles.previewImage}
          />
        ) : (
          <div className={styles.previewPlaceholder}><Icon name="pin" size={34} strokeWidth={1.3} /></div>
        )}
      </Link>
    );
  }

  return (
    <>
    {filterBar}
    <div className={styles.carousel}>
      <button
        className={styles.arrow}
        onClick={prev}
        aria-label="Previous attraction"
      >
        ‹
      </button>

      <div className={`${styles.track} ${animating ? styles.animating : ""}`}>
        {attractions.length > 1 && <PreviewCard card={leftCard} side="left" />}

        <Link
          key={currentCard._id}
          href={`/places/${slug}/${subId}/${currentCard._id}`}
          className={styles.mainCard}
        >
          <div className={styles.imageWrap}>
            {currentCard.image ? (
              <Image
                src={currentCard.image}
                alt={currentCard.name}
                fill
                className={styles.image}
              />
            ) : (
              <div className={styles.placeholder}><Icon name="pin" size={30} strokeWidth={1.3} /></div>
            )}
          </div>

          <div className={styles.body}>
            <CategoryTag id={currentCard.placeCategory} size="sm" />
            <h3>{currentCard.name}</h3>

            {currentCard.description && <p>{currentCard.description}</p>}

            <span>
              ★{" "}
              {currentCard.avgRating > 0
                ? currentCard.avgRating.toFixed(1)
                : "—"}{" "}
              · {currentCard.totalRatings} ratings
            </span>
          </div>
        </Link>

        {attractions.length > 1 && (
          <PreviewCard card={rightCard} side="right" />
        )}
      </div>

      <button
        className={styles.arrow}
        onClick={next}
        aria-label="Next attraction"
      >
        ›
      </button>
    </div>
    </>
  );
}
