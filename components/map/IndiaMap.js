"use client";
import { matchesFilters, placeCategory } from "@/lib/places/placeCategories";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadTopo, statesFromTopo, fitProjection, geoPath, labelPoint } from "./geo";
import { cameraFromProjection } from "@/components/geomap/camera";
import styles from "./IndiaMap.module.css";

const W = 800;
const H = 900;
const COLOURS = ["var(--map-1)", "var(--map-2)", "var(--map-3)", "var(--map-4)"];
// Labels: the full name when it fits inside the state, otherwise the official
// two-letter abbreviation; tiny UTs get a dot with the abbreviation beside it.
const LABEL = {
  "jammu-and-kashmir": "Jammu & Kashmir",
  "andaman-and-nicobar-islands": "Andaman & Nicobar Islands",
  "dadra-and-nagar-haveli-and-daman-and-diu": "Dadra & Nagar Haveli and Daman & Diu",
};
const ABBR = {
  "andaman-and-nicobar-islands": "AN", "andhra-pradesh": "AP", "arunachal-pradesh": "AR", assam: "AS",
  bihar: "BR", chandigarh: "CH", chhattisgarh: "CG", "dadra-and-nagar-haveli-and-daman-and-diu": "DD",
  delhi: "DL", goa: "GA", gujarat: "GJ", haryana: "HR", "himachal-pradesh": "HP", "jammu-and-kashmir": "JK",
  jharkhand: "JH", karnataka: "KA", kerala: "KL", ladakh: "LA", lakshadweep: "LD", "madhya-pradesh": "MP",
  maharashtra: "MH", manipur: "MN", meghalaya: "ML", mizoram: "MZ", nagaland: "NL", odisha: "OD",
  puducherry: "PY", punjab: "PB", rajasthan: "RJ", sikkim: "SK", "tamil-nadu": "TN", telangana: "TS",
  tripura: "TR", "uttar-pradesh": "UP", uttarakhand: "UK", "west-bengal": "WB",
};
const FONT = 10; // label font size in map units
const CHAR_W = 0.62; // average uppercase glyph width as a share of font size (with letter-spacing)

/** Choose full name, abbreviation, or an outside label for a state. */
function chooseLabel(slug, name, pt) {
  const full = (LABEL[slug] || name).toUpperCase();
  const fits = (text) => (text.length * FONT * CHAR_W) / 2 <= pt.r * 1.05 && FONT * 0.6 <= pt.r;
  if (fits(full)) return { text: full, mode: "inside" };
  // Two-line split for long two-word names (e.g. "MADHYA PRADESH").
  const words = full.split(" ");
  if (words.length >= 2) {
    const mid = Math.ceil(words.length / 2);
    const l1 = words.slice(0, mid).join(" ");
    const l2 = words.slice(mid).join(" ");
    const w = Math.max(l1.length, l2.length) * FONT * CHAR_W;
    if (w / 2 <= pt.r * 1.05 && FONT * 1.2 <= pt.r) return { lines: [l1, l2], mode: "inside" };
  }
  const abbr = ABBR[slug] || full.slice(0, 2);
  if (pt.r >= FONT * 0.75) return { text: abbr, mode: "inside" };
  return { text: abbr, mode: "outside" };
}

/**
 * The homepage India map.
 *
 * props:
 *  states:   { [mapSlug]: { name, stats } } from /api/map
 *  filter:   "all" | "popular" | "underrated" | "rare"
 *  type:     "all" or a place category id (cafe, beach…)
 *  selected: mapSlug of the open state (it stays highlighted behind the overlay)
 *  onSelect(mapSlug)
 *  onZoomIn({ lngLat, origin })  optional: a zoom-in gesture (pinch, ctrl/⌘ +
 *                wheel, double-click) asks for the street-level map. `origin`
 *                is the gesture point as a share of the map's width/height.
 *  apiRef        optional: filled with { camera(), origin(lngLat) } so the
 *                street-level map can start at exactly this view.
 */
export default function IndiaMap({ states, markers = [], filter, type = "all", selected, onSelect, onZoomIn, apiRef }) {
  const [fc, setFc] = useState(null);
  const [hover, setHover] = useState(null); // { slug, x, y }
  const wrapRef = useRef(null);
  const svgRef = useRef(null);

  useEffect(() => {
    let live = true;
    loadTopo("/maps/india-states.json").then((t) => live && setFc(statesFromTopo(t)));
    return () => {
      live = false;
    };
  }, []);

  const projection = useMemo(() => (fc ? fitProjection(fc, W, H, 12) : null), [fc]);

  // Expose the current view for the d3 → MapLibre handover.
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = projection
      ? {
          camera() {
            const r = wrapRef.current.getBoundingClientRect();
            return cameraFromProjection(projection, { W, H, width: r.width, height: r.height });
          },
          origin(lngLat) {
            const [x, y] = projection(lngLat);
            return { x: x / W, y: y / H };
          },
        }
      : null;
  }, [apiRef, projection]);

  // Zoom-in gestures hand over to the street-level map. Plain wheel and
  // one-finger drags are left alone so the page still scrolls normally.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !projection || !onZoomIn) return;
    const toMap = (clientX, clientY) => {
      const pt = svgRef.current.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const { x, y } = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());
      return { lngLat: projection.invert([x, y]), origin: { x: x / W, y: y / H } };
    };
    let fired = false;
    const fire = (clientX, clientY) => {
      if (fired) return;
      fired = true;
      setTimeout(() => (fired = false), 800);
      onZoomIn(toMap(clientX, clientY));
    };
    const onWheel = (e) => {
      // Trackpad pinch arrives as ctrl + wheel; ⌘/ctrl + mouse wheel too.
      if ((e.ctrlKey || e.metaKey) && e.deltaY < 0) {
        e.preventDefault();
        fire(e.clientX, e.clientY);
      }
    };
    const onDbl = (e) => {
      e.preventDefault();
      fire(e.clientX, e.clientY);
    };
    // Two-finger pinch on touch screens.
    const pts = new Map();
    let startDist = 0;
    const dist = () => {
      const [a, b] = [...pts.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const onDown = (e) => {
      if (e.pointerType !== "touch") return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) startDist = dist();
    };
    const onMove = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && startDist > 0 && dist() > startDist * 1.18) {
        const [a, b] = [...pts.values()];
        startDist = 0;
        fire((a.x + b.x) / 2, (a.y + b.y) / 2);
      }
    };
    const onUp = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) startDist = 0;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("dblclick", onDbl);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("dblclick", onDbl);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [projection, onZoomIn]);

  const placed = useMemo(() => {
    if (!projection) return [];
    return markers
      .filter((m) => matchesFilters(m, filter, type))
      .map((m) => {
        const [x, y] = projection([m.lng, m.lat]);
        return { ...m, x, y };
      });
  }, [markers, projection, filter, type]);

  const shapes = useMemo(() => {
    if (!fc) return [];
    const path = geoPath(projection);
    return fc.features.map((f) => {
      const area = path.area(f);
      const [cx, cy] = path.centroid(f);
      const [[x0, y0], [x1, y1]] = path.bounds(f);
      const pt = labelPoint(f, projection) || { x: cx, y: cy, r: 0 };
      const label = chooseLabel(f.properties.slug, f.properties.name, pt);
      return {
        pt,
        label,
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
        tiny: area < 60 || label.mode === "outside", // Delhi, Chandigarh, Puducherry, Lakshadweep, ...
      };
    });
  }, [fc, projection]);

  const countFor = (slug) => {
    const s = states?.[slug]?.stats;
    if (!s) return 0;
    return countOf(s, filter, type);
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
    <div ref={wrapRef} className={`${styles.wrap} ${onZoomIn ? styles.pinchable : ""}`} onPointerLeave={() => setHover(null)}>
      <svg
        ref={svgRef}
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
          {/* Coastline and borders: every state stroked thick underneath, so
              only the outer half shows around the country's edge. */}
          <g className={styles.outline} aria-hidden="true">
            {shapes.map((s) => (
              <path key={`o-${s.slug}`} d={s.d} />
            ))}
          </g>
          {shapes.map((s) => {
            const dim = (filter !== "all" || type !== "all") && countFor(s.slug) === 0;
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
                <circle cx={s.pt.x} cy={s.pt.y} r={12} fill="transparent" />
                <circle cx={s.pt.x} cy={s.pt.y} r={hover?.slug === s.slug ? 6 : 4.5} className={styles.utDotMark} />
              </g>
            ))}

          {/* Place markers */}
          {placed.map((m) => (
            <circle
              key={m.id}
              cx={m.x}
              cy={m.y}
              r={m.kind === "city" ? 4 : 3}
              className={`${styles.placeDot} ${styles[`pd_${m.category}`]}`}
              onClick={() => onSelect(m.mapSlug)}
            >
              <title>{m.name}</title>
            </circle>
          ))}

          {/* Every state and UT is labelled; small ones use their abbreviation */}
          {shapes.map((s) => {
            const { label, pt } = s;
            if (label.mode === "outside" || s.tiny) {
              const { x, y } = pt;
              return (
                <text key={`l-${s.slug}`} x={x + 8} y={y} className={`${styles.label} ${styles.labelOut}`} dominantBaseline="middle">
                  {label.text}
                </text>
              );
            }
            if (label.lines) {
              return (
                <text key={`l-${s.slug}`} x={pt.x} y={pt.y} className={styles.label} textAnchor="middle">
                  <tspan x={pt.x} dy="-0.15em">{label.lines[0]}</tspan>
                  <tspan x={pt.x} dy="1.15em">{label.lines[1]}</tspan>
                </text>
              );
            }
            return (
              <text key={`l-${s.slug}`} x={pt.x} y={pt.y} className={styles.label} textAnchor="middle" dominantBaseline="middle">
                {label.text}
              </text>
            );
          })}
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
            type={type}
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
            flip={flip}
          />
        );
      })()}

      {!fc && <div className={styles.loading}>Loading map…</div>}
    </div>
  );
}

/** Places in a state's stats that pass both filters. */
function countOf(s, filter, type) {
  const t = type === "all" ? s : s.types?.[type];
  if (!t) return 0;
  return filter === "all" ? t.total : t[filter] || 0;
}

function StatCard({ name, data, filter, type, style, flip }) {
  const s = data?.stats;
  const kind = type !== "all" ? placeCategory(type) : null;
  const what = [filter !== "all" ? filter : null, kind ? kind.label.toLowerCase() : null].filter(Boolean).join(" ");
  return (
    <div className={`${styles.card} ${flip ? styles.cardFlip : ""}`} style={style} role="status">
      <div className={styles.cardName}>{name}</div>
      {s && s.total > 0 ? (
        <>
          <div className={styles.cardBig}>
            {countOf(s, filter, type)}
            <span>{what ? ` ${what}` : " places"}</span>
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
