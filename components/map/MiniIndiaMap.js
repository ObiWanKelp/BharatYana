"use client";
import { useEffect, useMemo, useState } from "react";
import { loadTopo, statesFromTopo, fitProjection, geoPath } from "./geo";
import styles from "./MiniIndiaMap.module.css";

const W = 400;
const H = 450;

/** Small India map with the given states filled in (a traveller's "scratch map"). */
export default function MiniIndiaMap({ visited = [] }) {
  const [fc, setFc] = useState(null);
  useEffect(() => {
    loadTopo("/maps/india-states.json").then((t) => setFc(statesFromTopo(t)));
  }, []);
  const set = useMemo(() => new Set(visited), [visited]);
  const paths = useMemo(() => {
    if (!fc) return [];
    const path = geoPath(fitProjection(fc, W, H, 6));
    return fc.features.map((f) => ({ slug: f.properties.slug, name: f.properties.name, d: path(f) }));
  }, [fc]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-label={`Visited ${visited.length} states and union territories`}>
      {paths.map((p, i) => (
        <path
          key={p.slug}
          d={p.d}
          className={set.has(p.slug) ? styles.on : styles.off}
          style={set.has(p.slug) ? { animationDelay: `${i * 25}ms` } : undefined}
        >
          <title>{p.name}{set.has(p.slug) ? " (visited)" : ""}</title>
        </path>
      ))}
    </svg>
  );
}
