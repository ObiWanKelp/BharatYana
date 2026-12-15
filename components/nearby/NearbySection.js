import NearbyList, { summarise } from "./NearbyList";
import styles from "./Nearby.module.css";

/** Server-rendered "Within 30 km: …" block for place pages. */
export default function NearbySection({ data, placeName }) {
  if (!data || data.total === 0) return null;
  const summary = summarise(data.counts);
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>
        Within {data.radiusKm} km{summary ? `: ${summary}` : ""}
      </h2>
      <p className={styles.sub}>Other places travellers have shared near {placeName}.</p>
      <NearbyList items={data.items} />
    </section>
  );
}
