"use client";
// A BrandMap with our places on it: clusters, markers, rare areas, the
// preview card for a marker and the list sheet for a cluster. Used by the
// homepage deep-zoom map and the state explorer.
import { matchesFilters } from "@/lib/places/placeCategories";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BrandMap from "./BrandMap";
import ClusterSheet from "./ClusterSheet";
import PlacePreviewCard from "@/components/map/PlacePreviewCard";
import { attachPlaces, CLUSTER_MAX_ZOOM } from "./placesLayer";
import styles from "./PlacesMap.module.css";

const isNarrow = () => typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches;

/**
 * props:
 *  view, cooperative, label        passed to BrandMap
 *  items, filter, type, rareRadiusKm  places to show (type: place category or "all")
 *                                   (already visibility-filtered by the API)
 *  viewer                          public viewer (for the locked card)
 *  active, onActive(id)            optional controlled selection
 *  onReady(map, ctx)               extra setup (ctx has boundaries, maplibregl, places)
 *  children                        extra controls drawn over the map
 */
export default function PlacesMap({
  view,
  cooperative,
  label,
  items,
  filter = "all",
  type = "all",
  rareRadiusKm = 20,
  viewer,
  active: activeProp,
  onActive,
  onReady,
  showLegend = true,
  children,
}) {
  const router = useRouter();
  const mapRef = useRef(null);
  const placesRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [activeState, setActiveState] = useState(null);
  const active = activeProp !== undefined ? activeProp : activeState;
  const setActive = useCallback(
    (id) => {
      setActiveState(id);
      onActive?.(id);
    },
    [onActive],
  );
  const [cluster, setCluster] = useState(null); // { items, canSplit, expansionZoom, center }
  const [px, setPx] = useState(null);

  const byId = useRef(new Map());
  useEffect(() => {
    byId.current = new Map((items || []).map((i) => [i.id, i]));
  }, [items]);

  const handleReady = useCallback(
    (map, ctx) => {
      mapRef.current = map;
      placesRef.current = attachPlaces(
        map,
        {
          onMarker: (it) => {
            setCluster(null);
            setActive(it.id);
          },
          onArea: (it) => {
            setCluster(null);
            setActive(it.id);
          },
          onCluster: (c) => {
            setActive(null);
            setCluster(c);
          },
          onBackground: () => {
            setActive(null);
            setCluster(null);
          },
        },
        { rareRadiusKm },
      );
      setReady(true);
      onReady?.(map, { ...ctx, places: placesRef.current });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rareRadiusKm],
  );

  // Data and filter changes go straight to the clustered source.
  useEffect(() => {
    if (ready) placesRef.current?.setItems(items, filter, type);
  }, [ready, items, filter, type]);

  useEffect(() => {
    if (ready) placesRef.current?.setActive(active);
  }, [ready, active]);

  // Keep the preview card next to its marker while the map moves.
  const activeItem = active ? byId.current.get(active) || (items || []).find((i) => i.id === active) : null;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !activeItem || isNarrow()) {
      setPx(null);
      return;
    }
    const ll = activeItem.locked ? activeItem.approx : activeItem.location;
    if (!ll) return setPx(null);
    const update = () => {
      const p = map.project([ll.lng, ll.lat]);
      setPx({ x: p.x, y: p.y });
    };
    update();
    map.on("move", update);
    return () => map.off("move", update);
  }, [ready, activeItem]);

  // A filter that hides the open place closes its card.
  useEffect(() => {
    if (activeItem && !matchesFilters(activeItem, filter, type)) setActive(null);
    setCluster(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, type]);

  const zoomIntoCluster = () => {
    const map = mapRef.current;
    if (!map || !cluster) return;
    map.easeTo({ center: cluster.center, zoom: Math.min(cluster.expansionZoom ?? map.getZoom() + 2, 18), duration: 500 });
    setCluster(null);
  };

  const pickFromCluster = (it) => {
    const map = mapRef.current;
    setCluster(null);
    setActive(it.id);
    if (map && it.location) {
      map.easeTo({
        center: [it.location.lng, it.location.lat],
        zoom: Math.max(map.getZoom(), CLUSTER_MAX_ZOOM + 1),
        padding: isNarrow() ? { top: 0, bottom: 150, left: 0, right: 0 } : undefined,
        duration: 600,
      });
    }
  };

  return (
    <BrandMap view={view} cooperative={cooperative} onReady={handleReady} label={label}>
      {children}

      {showLegend && (
        <div className={styles.legend} aria-hidden>
          <span className={styles.lgPopular}>Popular</span>
          <span className={styles.lgUnderrated}>Underrated</span>
          <span className={styles.lgRare}>Rare</span>
        </div>
      )}

      {cluster && (
        <ClusterSheet
          items={cluster.items}
          canSplit={cluster.canSplit}
          onZoom={zoomIntoCluster}
          onPick={pickFromCluster}
          onClose={() => setCluster(null)}
        />
      )}

      {activeItem && (
        <PlacePreviewCard
          item={activeItem}
          viewer={viewer}
          anchor={px ? { px } : null}
          onOpen={() => activeItem.href && router.push(activeItem.href)}
          onClose={() => setActive(null)}
        />
      )}
    </BrandMap>
  );
}
