"use client";

import { useState } from "react";
import styles from "./SubplaceActions.module.css";
import Icon from "@/components/Icon";

export default function SubplaceActions({
  slug,
  subId,
  attractionId,
  initialVisited,
  initialFavourited,
  initialVisits,
  initialFavourites,
  isLoggedIn,
}) {
  const [visited, setVisited] = useState(initialVisited);
  const [favourited, setFavourited] = useState(initialFavourited);

  const [visits, setVisits] = useState(initialVisits);
  const [favourites, setFavourites] = useState(initialFavourites);

  const [visitPending, setVisitPending] = useState(false);
  const [favPending, setFavPending] = useState(false);

  const base = attractionId
    ? `/api/places/${slug}/subplaces/${subId}/attractions/${attractionId}`
    : `/api/places/${slug}/subplaces/${subId}`;

  async function toggleVisit() {
    if (!isLoggedIn || visitPending) return;

    const previousVisited = visited;
    const previousVisits = visits;

    const next = !visited;

    setVisited(next);
    setVisits((v) => v + (next ? 1 : -1));
    setVisitPending(true);

    try {
      const res = await fetch(`${base}/visit`, {
        method: "POST",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setVisited(previousVisited);
        setVisits(previousVisits);
      } else {
        setVisited(data.visited);
        setVisits(data.totalVisits);
      }
    } catch {
      setVisited(previousVisited);
      setVisits(previousVisits);
    } finally {
      setVisitPending(false);
    }
  }

  async function toggleFavourite() {
    if (!isLoggedIn || favPending) return;

    const previousFavourite = favourited;
    const previousFavourites = favourites;

    const next = !favourited;

    setFavourited(next);
    setFavourites((f) => f + (next ? 1 : -1));
    setFavPending(true);

    try {
      const res = await fetch(`${base}/favourite`, {
        method: "POST",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setFavourited(previousFavourite);
        setFavourites(previousFavourites);
      } else {
        setFavourited(data.favourited);
        setFavourites(data.totalFavourites);
      }
    } catch {
      setFavourited(previousFavourite);
      setFavourites(previousFavourites);
    } finally {
      setFavPending(false);
    }
  }

  return (
    <div className={styles.actions}>
      <button
        type="button"
        className={`${styles.btn} ${
          visited ? styles.visitedActive : styles.visitedInactive
        }`}
        onClick={toggleVisit}
        disabled={!isLoggedIn || visitPending}
        title={!isLoggedIn ? "Log in to mark as visited" : undefined}
      >
        <span className={styles.btnIcon}><Icon name={visited ? "visited" : "compass"} size={18} /></span>

        <span className={styles.btnLabel}>
          {visited ? "Visited" : "Mark as Visited"}
        </span>

        <span className={styles.btnCount}>{visits}</span>
      </button>

      <button
        type="button"
        className={`${styles.btn} ${
          favourited ? styles.favActive : styles.favInactive
        }`}
        onClick={toggleFavourite}
        disabled={!isLoggedIn || favPending}
        title={!isLoggedIn ? "Log in to favourite" : undefined}
      >
        <span className={styles.btnIcon}><Icon name="heart" size={18} filled={favourited} /></span>

        <span className={styles.btnLabel}>
          {favourited ? "Favourited" : "Favourite"}
        </span>

        <span className={styles.btnCount}>{favourites}</span>
      </button>

      {!isLoggedIn && (
        <p className={styles.loginHint}>
          <a href="/login">Log in</a> to interact
        </p>
      )}
    </div>
  );
}
