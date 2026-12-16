"use client";
import { BRAND, titled } from "@/lib/brand";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import IndiaMap from "./IndiaMap";
import StateExplorer from "./StateExplorer";
import CategoryFilter from "./CategoryFilter";
import PlacesCarousel from "./PlacesCarousel";
import TypeFilter from "@/components/categories/TypeFilter";
import { matchesFilters, placeCategory } from "@/lib/places/placeCategories";
import Walkthrough, { TOUR_KEY } from "./Walkthrough";
import styles from "./HomeExplorer.module.css";
import BlurText from "@/components/reactbits/BlurText";
import CountUp from "@/components/reactbits/CountUp";

// The street-level map (maplibre-gl) is only downloaded when someone zooms
// in, or once they show interest by pointing at the map.
const loadDeepMap = () => import("@/components/geomap/DeepMap");
const DeepMap = dynamic(loadDeepMap, { ssr: false, loading: () => null });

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
  const [type, setType] = useState("all"); // place category: "all" or an id
  const selected = params.get("state");
  const focus = params.get("focus");

  const { states, places, markers = [], viewer } = initial;

  // First-visit tour: -1 = off, 0 hover, 1 open, 2 rare filter.
  const [tour, setTour] = useState(-1);
  const [rareTried, setRareTried] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(TOUR_KEY) && !params.get("state")) setTour(0);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const endTour = useCallback(() => {
    setTour(-1);
    try {
      localStorage.setItem(TOUR_KEY, "1");
    } catch {}
  }, []);
  useEffect(() => {
    if (tour >= 0 && tour < 2 && selected) setTour(2);
  }, [selected, tour]);
  const pickFilter = useCallback(
    (f) => {
      setFilter(f);
      if (tour === 2 && f === "rare") setRareTried(true);
    },
    [tour],
  );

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

  // ── d3 → MapLibre handover ──
  // phase: "d3" → "opening" (MapLibre loading underneath) → "deep" (d3 has
  // zoomed and faded away) → "closing" → "d3".
  const indiaApi = useRef(null);
  const [deep, setDeep] = useState(null); // { start, target, origin }
  const [phase, setPhase] = useState("d3");
  const lastPoint = useRef({ x: 0.5, y: 0.5 });

  const recordPoint = useCallback((e) => {
    const r = e.currentTarget.getBoundingClientRect();
    lastPoint.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }, []);

  const goDeep = useCallback(
    (target, origin) => {
      const api = indiaApi.current;
      if (!api) {
        if (target.slug) openState(target.slug);
        return;
      }
      setDeep({ start: api.camera(), target, origin: origin || lastPoint.current });
      setPhase("opening");
      if (tour >= 0 && tour < 2) setTour(2);
    },
    [openState, tour],
  );
  const deepShown = useCallback(() => setPhase("deep"), []);
  const leaveDeep = useCallback(() => {
    setPhase("closing");
    setTimeout(() => {
      setDeep(null);
      setPhase("d3");
    }, 420);
  }, []);

  // Warm the map bundle once the browser is idle, so the first zoom is quick.
  // Skipped on data-saver and slow connections.
  useEffect(() => {
    const c = navigator.connection;
    if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 2500));
    const id = idle(() => loadDeepMap(), { timeout: 6000 });
    return () => (window.cancelIdleCallback || clearTimeout)(id);
  }, []);

  const filtered = useMemo(() => places.filter((p) => matchesFilters(p, filter, type)), [places, filter, type]);

  // How many places of each category there are (for the active popularity filter).
  const typeCounts = useMemo(() => {
    const c = {};
    for (const s of Object.values(states)) {
      for (const [id, t] of Object.entries(s.stats.types || {})) {
        c[id] = (c[id] || 0) + (filter === "all" ? t.total : t[filter] || 0);
      }
    }
    return c;
  }, [states, filter]);
  const typeLabel = placeCategory(type)?.label;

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
          <BlurText
            as="h1"
            className={styles.title}
            text="Discover India beyond the guidebook."
            trigger="load"
            animateBy="words"
            delay={90}
            blur={8}
            distance={22}
            stepDuration={0.4}
          />
          <p className={styles.lede}>
            Hidden gems, underrated towns and rare places, shared by travellers who have actually been there.
            Hover over a state to see what&apos;s there, then click (or tap) to explore.
          </p>
          <div className={styles.filters}>
            <CategoryFilter value={filter} onChange={pickFilter} pulse={tour === 2 && !rareTried ? "rare" : undefined} />
            <TypeFilter value={type} onChange={setType} counts={typeCounts} />
          </div>
          <dl className={styles.numbers}>
            <div><dt><CountUp to={totals.places} duration={1.4} delay={0.5} /></dt><dd>places shared</dd></div>
            <div><dt><CountUp to={36} duration={1.4} delay={0.6} /></dt><dd>states &amp; UTs</dd></div>
            <div><dt><CountUp to={totals.rare} duration={1.4} delay={0.7} /></dt><dd>rare finds</dd></div>
          </dl>
          {viewer.loggedIn && !viewer.rareUnlocked && (
            <p className={styles.unlock}>
              <span className="pill pill-rare">Rare</span> {viewer.contributions} of {viewer.required} approved
              contributions to unlock rare places
            </p>
          )}
        </div>
        <div
          className={styles.mapCol}
          onPointerOver={(e) => tour === 0 && e.target.tagName === "path" && setTour(1)}
        >
          <div className={`${styles.stage} ${deep ? styles.stageDeep : ""}`} onPointerDownCapture={recordPoint} onPointerEnter={() => loadDeepMap()}>
            <div
              className={`${styles.d3Layer} ${phase === "deep" ? styles.d3Out : ""}`}
              style={deep ? { transformOrigin: `${deep.origin.x * 100}% ${deep.origin.y * 100}%` } : undefined}
              aria-hidden={phase === "deep" ? true : undefined}
            >
              <IndiaMap
                states={states}
                markers={markers}
                filter={filter}
                type={type}
                selected={selected}
                onSelect={(slug) => goDeep({ slug })}
                onZoomIn={({ lngLat, origin }) => goDeep({ lngLat }, origin)}
                apiRef={indiaApi}
              />
            </div>
            {deep && (
              <div className={`${styles.deepLayer} ${phase === "deep" ? styles.deepIn : ""}`}>
                <DeepMap
                  start={deep.start}
                  target={deep.target}
                  states={states}
                  filter={filter}
                  type={type}
                  viewer={viewer}
                  onShown={deepShown}
                  onExit={leaveDeep}
                  onExplore={openState}
                />
              </div>
            )}
            {phase === "opening" && <div className={styles.opening}>Zooming in…</div>}
          </div>
          <p className={styles.credit}>
            {phase === "deep"
              ? "Pinch or use two fingers to move the map. Zoom out to return to the India map."
              : "Boundaries as officially depicted by the Government of India. Data: DataMeet. Pinch, double-click or tap a state to zoom in."}
          </p>
        </div>
      </section>

      <section className={`${styles.carousel} ${selected ? styles.behind : ""}`}>
        <div className={styles.carouselHead}>
          <h2>{typeLabel ? `${COPY[filter]}: ${typeLabel}` : COPY[filter]}</h2>
          <p>{filter === "rare" ? "Rare places stay hidden until you've contributed." : "Swipe through places from across the country."}</p>
        </div>
        <PlacesCarousel
          places={filtered}
          onLockedClick={(p) => openState(p.mapSlug)}
          emptyText={
            filter === "all" && type === "all"
              ? "No places yet. Open a state on the map and recommend the first one."
              : `No ${[filter !== "all" && filter, typeLabel && typeLabel.toLowerCase()].filter(Boolean).join(" ")} places yet. Know one? Open its state and recommend it.`
          }
        />
      </section>

      {selected && (
        <StateExplorer
          key={selected}
          mapSlug={selected}
          stateName={selectedName}
          filter={filter}
          onFilter={pickFilter}
          type={type}
          onType={setType}
          pulse={tour === 2 && !rareTried ? "rare" : undefined}
          onClose={closeState}
          viewer={viewer}
          focus={focus}
        />
      )}

      {tour >= 0 && (
        <Walkthrough
          step={tour}
          rareTried={rareTried}
          viewer={viewer}
          onSkip={endTour}
          onNext={() => setTour((t) => t + 1)}
        />
      )}
    </>
  );
}
