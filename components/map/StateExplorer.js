"use client";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { zoom as d3zoom, zoomIdentity } from "d3-zoom";
import { select } from "d3-selection";
import { loadTopo, stateFromTopo, fitProjection, geoPath, kmToPixels, districtLabels, districtFits } from "./geo";
import CategoryFilter from "./CategoryFilter";
import PlacePreviewCard from "./PlacePreviewCard";
import styles from "./StateExplorer.module.css";

const W = 760;
const H = 680;

/**
 * Large centred overlay for one state: boundary, districts, cities and
 * place markers. The India map stays behind it, blurred and dimmed.
 */
export default function StateExplorer({ mapSlug, stateName, filter, onFilter, onClose, viewer, focus, pulse }) {
  const router = useRouter();
  const [geo, setGeo] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [active, setActive] = useState(null); // item id
  const [t, setT] = useState(zoomIdentity);
  // Keep labels and markers a constant on-screen size, whatever the zoom
  // level or how small the SVG is drawn (phones).
  const [fit, setFit] = useState(1);
  const k = t.k * fit;
  const svgRef = useRef(null);
  const gRef = useRef(null);
  const zoomRef = useRef(null);
  const closeRef = useRef(null);

  // Load boundary + data in parallel.
  useEffect(() => {
    let live = true;
    setGeo(null);
    setData(null);
    setError(null);
    setActive(null);
    loadTopo(`/maps/states/${mapSlug}.json`)
      .then((t) => live && setGeo(stateFromTopo(t)))
      .catch(() => live && setError("Couldn't load the map for this state."));
    fetch(`/api/map/${mapSlug}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => live && setData(d))
      .catch(() => live && setError("Couldn't load places for this state."));
    return () => {
      live = false;
    };
  }, [mapSlug]);

  // Escape closes the card first, then the explorer. Lock page scroll.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (active) setActive(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const { projection, outlineD, districtDs, districtLbls } = useMemo(() => {
    if (!geo) return {};
    const p = fitProjection(geo.outline, W, H, 40);
    const path = geoPath(p);
    return {
      projection: p,
      outlineD: path(geo.outline),
      districtDs: geo.districts.features.map((f) => ({ name: f.properties.name, d: path(f) })),
      districtLbls: districtLabels(geo.districts.features, p),
    };
  }, [geo]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) setFit(Math.min(1.25, Math.max(0.45, Math.min(r.width / W, r.height / H))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [projection]);

  // Zoom & pan.
  useEffect(() => {
    if (!projection || !svgRef.current) return;
    const z = d3zoom()
      .scaleExtent([1, 8])
      .translateExtent([
        [-W * 0.25, -H * 0.25],
        [W * 1.25, H * 1.25],
      ])
      .on("zoom", (e) => {
        select(gRef.current).attr("transform", e.transform);
        setT(e.transform);
      });
    zoomRef.current = z;
    const svg = select(svgRef.current);
    svg.call(z).call(z.transform, zoomIdentity);
    return () => svg.on(".zoom", null);
  }, [projection]);

  // Coming back from a place page: reopen that place's preview card.
  useEffect(() => {
    if (focus && data?.items?.some((i) => i.id === focus)) setActive(focus);
  }, [focus, data]);

  const zoomBy = (f) => zoomRef.current && select(svgRef.current).transition().duration(300).call(zoomRef.current.scaleBy, f);

  const items = useMemo(() => {
    const all = data?.items || [];
    return filter === "all" ? all : all.filter((i) => i.category === filter);
  }, [data, filter]);

  const placed = useMemo(() => {
    if (!projection) return [];
    return items
      .map((it) => {
        if (it.locked && it.approx) {
          const ll = [it.approx.lng, it.approx.lat];
          const [x, y] = projection(ll);
          return { ...it, x, y, r: Math.max(18, kmToPixels(projection, ll, data.rareRadiusKm)) };
        }
        if (!it.locked && it.location) {
          const [x, y] = projection([it.location.lng, it.location.lat]);
          return { ...it, x, y };
        }
        return null;
      })
      .filter(Boolean);
  }, [items, projection, data]);

  const refCities = useMemo(() => {
    if (!projection || !data) return [];
    const taken = new Set(
      (data.items || []).filter((i) => i.kind === "city" && !i.locked).map((i) => i.name.toLowerCase()),
    );
    return data.referenceCities
      .filter((c) => !taken.has(c.name.toLowerCase()))
      .map((c) => {
        const [x, y] = projection([c.lng, c.lat]);
        return { ...c, x, y };
      });
  }, [projection, data]);

  // Pinned tips appear once you zoom in, so the overview stays clean.
  const tipPins = useMemo(() => {
    if (!projection || t.k < 2.5) return [];
    return items.flatMap((it) =>
      it.locked
        ? []
        : (it.tipPins || []).map((p) => {
            const [x, y] = projection([p.lng, p.lat]);
            return { ...p, x, y, itemId: it.id, place: it.name };
          }),
    );
  }, [items, projection, t.k]);

  const activeItem = active && (data?.items || []).find((i) => i.id === active);
  const activePlaced = active && placed.find((p) => p.id === active);

  const open = useCallback(
    (item) => {
      if (item && !item.locked && item.href) router.push(item.href);
    },
    [router],
  );

  const s = data?.stats;
  const title = data?.name || stateName;

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={`Explore ${title}`}>
      <div className={styles.backdrop} onClick={onClose} />
      <div className={styles.panel}>
        {/* ── Map side ── */}
        <div className={styles.mapSide} onClick={(e) => e.target === e.currentTarget && setActive(null)}>
          {!geo && !error && <div className={styles.loading}>Loading {stateName}…</div>}
          {error && <div className={styles.loading}>{error}</div>}
          {geo && (
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className={styles.svg}
              onClick={(e) => e.target === svgRef.current && setActive(null)}
            >
              <g ref={gRef}>
                <path d={outlineD} className={styles.stateFill} />
                {districtDs.map((d, i) => (
                  <path key={i} d={d.d} className={styles.district}>
                    <title>{d.name}</title>
                  </path>
                ))}
                <path d={outlineD} className={styles.stateLine} />

                {/* District names: shown when they fit at the current zoom */}
                {districtLbls
                  .filter((l) => districtFits(l, k))
                  // Skip names that would collide with a city or place label.
                  .filter((l) => ![...refCities, ...placed].some((c) => Math.abs(c.x - l.x) * k < 70 && Math.abs(c.y - l.y) * k < 16))
                  .map((l) => (
                    <text
                      key={l.name}
                      transform={`translate(${l.x},${l.y}) scale(${1 / k})`}
                      className={styles.districtLabel}
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {l.name}
                    </text>
                  ))}

                {/* Reference cities */}
                {refCities.map((c) => (
                  <g key={c.name} transform={`translate(${c.x},${c.y}) scale(${1 / k})`} className={styles.refCity}>
                    <circle r={c.capital ? 3.6 : 2.6} />
                    <text x={6} y={4} className={c.capital ? styles.capital : undefined}>
                      {c.name}
                    </text>
                  </g>
                ))}

                {/* Locked rare areas */}
                {placed
                  .filter((p) => p.locked)
                  .map((p) => (
                    <g key={p.id} className={styles.rareArea} onClick={() => setActive(p.id)}>
                      <circle cx={p.x} cy={p.y} r={p.r} />
                      <text x={p.x} y={p.y} transform={`translate(${p.x},${p.y}) scale(${1 / k}) translate(${-p.x},${-p.y})`} textAnchor="middle" dominantBaseline="central">
                        ?
                      </text>
                    </g>
                  ))}

                {/* Pinned tips (zoomed in only) */}
                {tipPins.map((p) => (
                  <g
                    key={p.id}
                    transform={`translate(${p.x},${p.y}) scale(${1 / k})`}
                    className={styles.tipPin}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActive(p.itemId);
                    }}
                  >
                    <rect x={-4} y={-4} width={8} height={8} rx={1.5} transform="rotate(45)" />
                    <title>{`Tip at ${p.place}: ${p.text}`}</title>
                  </g>
                ))}

                {/* Places */}
                {placed
                  .filter((p) => !p.locked)
                  .map((p) => (
                    <g
                      key={p.id}
                      transform={`translate(${p.x},${p.y}) scale(${1 / k})`}
                      className={`${styles.marker} ${styles[`m_${p.category}`]} ${active === p.id ? styles.markerActive : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActive(p.id);
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={p.name}
                      onKeyDown={(e) => e.key === "Enter" && setActive(p.id)}
                    >
                      {p.kind === "city" ? (
                        <>
                          <circle r={8} className={styles.cityRing} />
                          <circle r={3.5} className={styles.dot} />
                          <text x={12} y={4} className={styles.cityLabel}>
                            {p.name}
                          </text>
                        </>
                      ) : (
                        <>
                          <path d="M0,0 C-6,-8 -9,-12 -9,-17 A9,9 0 1 1 9,-17 C9,-12 6,-8 0,0 Z" className={styles.pin} />
                          <circle cy={-17} r={3.2} fill="#fff" />
                        </>
                      )}
                    </g>
                  ))}
              </g>
            </svg>
          )}

          <div className={styles.zoomCtl}>
            <button type="button" onClick={() => zoomBy(1.6)} aria-label="Zoom in">+</button>
            <button type="button" onClick={() => zoomBy(1 / 1.6)} aria-label="Zoom out">−</button>
          </div>

          <div className={styles.legend}>
            <span className={styles.lgPopular}>Popular</span>
            <span className={styles.lgUnderrated}>Underrated</span>
            <span className={styles.lgRare}>Rare</span>
          </div>

          {activeItem && (
            <PlacePreviewCard
              item={activeItem}
              viewer={viewer}
              anchor={
                activePlaced
                  ? { x: activePlaced.x, y: activePlaced.y, t, svg: svgRef.current }
                  : null
              }
              onOpen={() => open(activeItem)}
              onClose={() => setActive(null)}
            />
          )}
        </div>

        {/* ── Sidebar ── */}
        <aside className={styles.side}>
          <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ×
          </button>
          <p className={styles.eyebrow}>State explorer</p>
          <h2 className={styles.title}>{title}</h2>
          {data?.description && <p className={styles.desc}>{data.description}</p>}

          {s && (
            <div className={styles.stats}>
              <div><strong>{s.total}</strong><span>places</span></div>
              <div><strong>{s.cities}</strong><span>cities</span></div>
              <div><strong>{s.avgRating > 0 ? s.avgRating.toFixed(1) : "–"}</strong><span>avg rating</span></div>
            </div>
          )}

          <CategoryFilter value={filter} onChange={onFilter} size="sm" pulse={pulse} />

          <ul className={styles.list}>
            {data && items.length === 0 && (
              <li className={styles.empty}>
                {filter === "all"
                  ? "No places here yet. Know a spot worth visiting?"
                  : `No ${filter} places here yet.`}
              </li>
            )}
            {items.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  className={`${styles.row} ${active === it.id ? styles.rowActive : ""}`}
                  onClick={() => setActive(it.id)}
                  onDoubleClick={() => open(it)}
                >
                  <span className={`${styles.rowDot} ${styles[`d_${it.category}`]}`} />
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>{it.locked ? "Hidden rare place" : it.name}</span>
                    <span className={styles.rowMeta}>
                      {it.locked
                        ? `Unlock with ${viewer?.required ?? 3} approved contributions`
                        : [it.kind === "city" ? (it.placeType === "spot" ? "Spot" : "Area") : it.cityName, it.avgRating > 0 ? `★ ${it.avgRating.toFixed(1)}` : null, !it.location ? "not on map yet" : null]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {data?.slug && (
            <Link href={`/places/${data.slug}`} className={`btn btn-secondary ${styles.allLink}`}>
              See all of {title} & recommend a place
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
