"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import IndiaMap from "./IndiaMap";
import StateExplorer from "./StateExplorer";
import CategoryFilter from "./CategoryFilter";
import PlacesCarousel from "./PlacesCarousel";
import styles from "./HomeExplorer.module.css";

const COPY = {
  all: "Places travellers love",
  popular: "Popular places",
  underrated: "Underrated places",
  rare: "Rare places",
};

/**
 * Homepage: India map with hover stats, category filters, a places carousel
 * and the state explorer overlay. `?state=<map-slug>` opens a state directly,
 * so explorer views can be shared and the back button closes them.
 */
export default function HomeExplorer({ initial }) {
  const router = useRouter();
  const params = useSearchParams();
  const [filter, setFilter] = useState("all");
  const selected = params.get("state");

  const { states, places, markers = [], viewer } = initial;

  // If we pushed the ?state= entry ourselves, closing goes back so the
  // browser's back button and the close button agree.
  const pushed = useRef(false);
  const openState = useCallback(
    (slug) => {
      const url = `/?state=${encodeURIComponent(slug)}`;
      if (pushed.current) router.replace(url, { scroll: false });
      else router.push(url, { scroll: false });
      pushed.current = true;
    },
    [router],
  );
  const closeState = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      router.back();
    } else {
      router.replace("/", { scroll: false });
    }
  }, [router]);

  const filtered = useMemo(
    () => (filter === "all" ? places : places.filter((p) => p.category === filter)),
    [places, filter],
  );

  const totals = useMemo(() => {
    const t = { places: 0, states: 0, rare: 0 };
    for (const s of Object.values(states)) {
      t.places += s.stats.total;
      t.rare += s.stats.rare;
      if (s.stats.total > 0) t.states += 1;
    }
    return t;
  }, [states]);

  const selectedName =
    states[selected]?.name ||
    (selected || "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <>
      <section className={`${styles.hero} ${selected ? styles.behind : ""}`} aria-hidden={selected ? true : undefined}>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>Truly Indian</p>
          <h1 className={styles.title}>
            Discover India <em>beyond</em> the guidebook.
          </h1>
          <p className={styles.lede}>
            Hidden gems, underrated towns and rare places, shared by travellers who have actually been there.
            Hover over a state to see what&apos;s there, then click (or tap) to explore.
          </p>
          <div className={styles.filters}>
            <CategoryFilter value={filter} onChange={setFilter} />
          </div>
          <dl className={styles.numbers}>
            <div><dt>{totals.places}</dt><dd>places shared</dd></div>
            <div><dt>36</dt><dd>states &amp; UTs</dd></div>
            <div><dt>{totals.rare}</dt><dd>rare finds</dd></div>
          </dl>
          {viewer.loggedIn && !viewer.rareUnlocked && (
            <p className={styles.unlock}>
              <span className="pill pill-rare">Rare</span> {viewer.contributions} of {viewer.required} approved
              contributions to unlock rare places
            </p>
          )}
        </div>
        <div className={styles.mapCol}>
          <IndiaMap states={states} markers={markers} filter={filter} selected={selected} onSelect={openState} />
          <p className={styles.credit}>Boundaries as officially depicted by the Government of India. Data: DataMeet.</p>
        </div>
      </section>

      <section className={`${styles.carousel} ${selected ? styles.behind : ""}`}>
        <div className={styles.carouselHead}>
          <h2>{COPY[filter]}</h2>
          <p>{filter === "rare" ? "Rare places stay hidden until you've contributed." : "Swipe through places from across the country."}</p>
        </div>
        <PlacesCarousel
          places={filtered}
          onLockedClick={(p) => openState(p.mapSlug)}
          emptyText={
            filter === "all"
              ? "No places yet. Open a state on the map and recommend the first one."
              : `No ${filter} places yet. Know one? Open its state and recommend it.`
          }
        />
      </section>

      {selected && (
        <StateExplorer
          key={selected}
          mapSlug={selected}
          stateName={selectedName}
          filter={filter}
          onFilter={setFilter}
          onClose={closeState}
          viewer={viewer}
        />
      )}
    </>
  );
}
