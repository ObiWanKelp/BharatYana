"use client";
import { useRef, useEffect } from "react";
import Icon from "@/components/Icon";
import Image from "next/image";
import styles from "./StateCarousel.module.css";

// places: [{ _id, name, slug, image }] — real data from DB passed via PlaceSearch
export default function StateCarousel({ places, onStateSelect, activeState }) {
  const trackRef = useRef(null);
  const animationRef = useRef(null);
  const pausedRef = useRef(false);

  const SPEED = 0.6;

  useEffect(() => {
    const animate = () => {
      if (trackRef.current && !pausedRef.current) {
        const el = trackRef.current;
        el.scrollLeft += SPEED;

        if (el.scrollLeft >= el.scrollWidth - el.clientWidth) {
          el.scrollLeft = 0;
        }
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  function handleMouseEnter() {
    pausedRef.current = true;
  }
  function handleMouseLeave() {
    pausedRef.current = false;
  }

  function scroll(dir) {
    if (!trackRef.current) return;

    trackRef.current.scrollBy({
      left: dir * 320,
      behavior: "smooth",
    });
  }

  function handleClick(name) {
    onStateSelect(activeState === name ? "" : name);
  }

  // Fallback if no places in DB yet
  if (!places || places.length === 0) return null;

  return (
    <div className={styles.section}>
      <h2 className={styles.heading}>
        Most Famous States
        <span className={styles.headingUnderline} />
      </h2>

      <div className={styles.arrows}>
        <button
          className={styles.arrow}
          onClick={() => scroll(-1)}
          aria-label="Scroll left"
        >
          ‹
        </button>
        <button
          className={styles.arrow}
          onClick={() => scroll(1)}
          aria-label="Scroll right"
        >
          ›
        </button>
      </div>

      <div className={styles.trackOuter}>
        <div
          className={styles.track}
          ref={trackRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleMouseEnter}
          onTouchEnd={handleMouseLeave}
        >
          {places.map((place) => (
            <button
              key={place._id}
              className={`${styles.card} ${activeState === place.name ? styles.active : ""}`}
              onClick={() => handleClick(place.name)}
              aria-pressed={activeState === place.name}
            >
              <div className={styles.imgWrap}>
                {place.image ? (
                  <Image
                    src={place.image}
                    alt={place.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className={styles.image}
                  />
                ) : (
                  <div className={styles.placeholder}><Icon name="compass" size={30} strokeWidth={1.2} /></div>
                )}
                <span className={styles.name}>{place.name}</span>
                {activeState === place.name && (
                  <span className={styles.activeTick} aria-hidden>
                    <Icon name="check" size={14} />
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
