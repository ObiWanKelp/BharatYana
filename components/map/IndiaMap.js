"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadTopo, statesFromTopo, fitProjection, geoPath } from "./geo";
import styles from "./IndiaMap.module.css";

const W = 800;
const H = 900;
const COLOURS = ["var(--map-1)", "var(--map-2)", "var(--map-3)", "var(--map-4)"];
// Short labels so the faint names fit inside the shapes.
const SHORT = {
  "andaman-and-nicobar-islands": "Andaman & Nicobar",
  "dadra-and-nagar-haveli-and-daman-and-diu": "DNH & DD",
  "jammu-and-kashmir": "J & K",
  "arunachal-pradesh": "Arunachal",
};

/**
 * The homepage India map.
 *
 * props:
 *  states:   { [mapSlug]: { name, stats } } from /api/map
 *  filter:   "all" | "popular" | "underrated" | "rare"
 *  selected: mapSlug of the open state (it stays highlighted behind the overlay)
 *  onSelect(mapSlug)
 */
export default function IndiaMap({ states, filter, selected, onSelect }) {
  const [fc, setFc] = useState(null);
  const [hover, setHover] = useState(null); // { slug, x, y }
  const wrapRef = useRef(null);

  useEffect(() => {
    let live = true;
    loadTopo("/maps/india-states.json").then((t) => live && setFc(statesFromTopo(t)));
    return () => {
      live = false;
    };
  }, []);

  const shapes = useMemo(() => {
    if (!fc) return [];
    const projection = fitProjection(fc, W, H, 12);
    const path = geoPath(projection);
    return fc.features.map((f) => {
      const area = path.area(f);
      const [cx, cy] = path.centroid(f);
      const [[x0, y0], [x1, y1]] = path.bounds(f);
      return {
        x0,
        x1,
        ymid: (y0 + y1) / 2,
        slug: f.properties.slug,
        name: f.properties.name,
        colour: COLOURS[f.properties.colour],
        d: path(f),
        cx,
        cy,
        area,
        tiny: area < 60, // Delhi, Chandigarh, Puducherry, Lakshadweep, ...
      };
    });
  }, [fc]);

  const countFor = (slug) => {
    const s = states?.[slug]?.stats;
    if (!s) return 0;
    return filter === "all" ? s.total : s[filter] || 0;
  };

  function move(e, slug) {
    if (hover?.slug !== slug) setHover({ slug });
  }

  function activate(e, slug) {
    // On touch screens there is no hover, so a tap opens the explorer directly.
    onSelect(slug);
    setHover(null);
  }

  const hovered = hover && shapes.find((s) => s.slug === hover.slug);

  return (
    <div ref={wrapRef} className={styles.wrap} onPointerLeave={() => setHover(null)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="img"
        aria-label="Map of India. Choose a state to explore."
      >
        <defs>
          <filter id="ti-lift" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#2A2520" floodOpacity="0.18" />
          </filter>
        </defs>

        <g className={fc ? styles.statesIn : styles.states}>
          {shapes.map((s) => {
            const dim = filter !== "all" && countFor(s.slug) === 0;
            const isHover = hover?.slug === s.slug;
            return (
              <path
                key={s.slug}
                d={s.d}
                fill={s.colour}
                className={[
                  styles.state,
                  dim && styles.dim,
                  isHover && styles.hover,
                  selected === s.slug && styles.selected,
                ]
                  .filter(Boolean)
                  .join(" ")}
                tabIndex={0}
                role="button"
                aria-label={`${s.name}: ${countFor(s.slug)} places`}
                onPointerMove={(e) => e.pointerType === "mouse" && move(e, s.slug)}
                onClick={(e) => activate(e, s.slug)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(s.slug);
                  }
                }}
                onFocus={() => setHover({ slug: s.slug })}
                onBlur={() => setHover(null)}
              />
            );
          })}

          {/* Hovered state redrawn on top so its lifted shadow isn't clipped by neighbours */}
          {hovered && !hovered.tiny && (
            <path d={hovered.d} fill={hovered.colour} className={styles.lifted} filter="url(#ti-lift)" pointerEvents="none" />
          )}

          {/* Small UTs get a dot so they can be found and clicked */}
          {shapes
            .filter((s) => s.tiny)
            .map((s) => (
              <g key={`dot-${s.slug}`} className={styles.utDot} onClick={() => onSelect(s.slug)} onPointerMove={(e) => e.pointerType === "mouse" && move(e, s.slug)}>
                <circle cx={s.cx} cy={s.cy} r={12} fill="transparent" />
                <circle cx={s.cx} cy={s.cy} r={hover?.slug === s.slug ? 6 : 4.5} className={styles.utDotMark} />
              </g>
            ))}

          {/* Faint labels for the larger states */}
          {shapes
            .filter((s) => s.area > 1800)
            .map((s) => (
              <text key={`l-${s.slug}`} x={s.cx} y={s.cy} className={styles.label} textAnchor="middle" dominantBaseline="middle">
                {(SHORT[s.slug] || s.name).toUpperCase()}
              </text>
            ))}
        </g>
      </svg>

      {hovered && (() => {
        // Card sits beside the state (not under the cursor) so the state stays visible.
        const flip = hovered.x1 > W * 0.62;
        const x = flip ? hovered.x0 : hovered.x1;
        const y = Math.max(H * 0.12, Math.min(hovered.ymid, H * 0.88));
        return (
          <StatCard
            key={hovered.slug}
            name={hovered.name}
            data={states?.[hovered.slug]}
            filter={filter}
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
            flip={flip}
          />
        );
      })()}

      {!fc && <div className={styles.loading}>Loading map…</div>}
    </div>
  );
}

function StatCard({ name, data, filter, style, flip }) {
  const s = data?.stats;
  return (
    <div className={`${styles.card} ${flip ? styles.cardFlip : ""}`} style={style} role="status">
      <div className={styles.cardName}>{name}</div>
      {s && s.total > 0 ? (
        <>
          <div className={styles.cardBig}>
            {filter === "all" ? s.total : s[filter] || 0}
            <span>{filter === "all" ? " places" : ` ${filter}`}</span>
          </div>
          <div className={styles.cardRows}>
            <span className={styles.rowPopular}>{s.popular} popular</span>
            <span className={styles.rowUnderrated}>{s.underrated} underrated</span>
            <span className={styles.rowRare}>{s.rare} rare</span>
          </div>
          <div className={styles.cardFoot}>
            {s.cities} {s.cities === 1 ? "city" : "cities"}
            {s.avgRating > 0 && <> · ★ {s.avgRating.toFixed(1)}</>}
          </div>
        </>
      ) : (
        <div className={styles.cardEmpty}>No places yet. Be the first to add one.</div>
      )}
      <div className={styles.cardCta}>Click to explore</div>
    </div>
  );
}
