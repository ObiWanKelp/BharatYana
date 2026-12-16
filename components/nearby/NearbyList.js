import Link from "next/link";
import { placeCategory } from "@/lib/places/placeCategories";
import Image from "next/image";
import Icon from "@/components/Icon";
import styles from "./Nearby.module.css";

const LABEL = { popular: "popular", underrated: "underrated", rare: "rare" };

/** "3 underrated spots and 2 popular places" */
export function summarise(counts) {
  const parts = ["underrated", "rare", "popular"]
    .filter((c) => counts?.[c] > 0)
    .map((c) => `${counts[c]} ${LABEL[c]} ${counts[c] === 1 ? "place" : "places"}`);
  if (parts.length <= 1) return parts[0] || "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export function fmtKm(km) {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

export default function NearbyList({ items }) {
  return (
    <ul className={styles.list}>
      {items.map((p) => (
        <li key={p.id}>
          <Link href={p.href} className={styles.card}>
            <span className={styles.thumb}>
              {p.image ? (
                <Image src={p.image} alt="" fill sizes="64px" className={styles.img} />
              ) : (
                <Icon name={p.kind === "city" ? "compass" : "pin"} size={20} />
              )}
            </span>
            <span className={styles.info}>
              <span className={styles.name}>{p.name}</span>
              <span className={styles.meta}>
                <span className={`${styles.dot} ${styles[p.category]}`} />
                {p.category[0].toUpperCase() + p.category.slice(1)}
                {" · "}
                {placeCategory(p.placeCategory)
                  ? `${placeCategory(p.placeCategory).icon} ${placeCategory(p.placeCategory).label}`
                  : p.kind === "city" ? (p.placeType === "spot" ? "Spot" : "Area") : "Spot"}
                {p.cityName && p.kind !== "city" ? ` in ${p.cityName}` : ""}
              </span>
            </span>
            <span className={styles.km}>{fmtKm(p.km)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
