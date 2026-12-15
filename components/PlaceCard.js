import Link from "next/link";
import Image from "next/image";
import styles from "./PlaceCard.module.css";
import Icon from "@/components/Icon";

export default function PlaceCard({ place, priority = false }) {
  return (
    <Link href={`/places/${place.slug}`} className={styles.card}>
      <div className={styles.imageWrap}>
        {place.image ? (
          <Image
            src={place.image}
            alt={place.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={styles.image}
          />
        ) : (
          <div className={styles.placeholder}><Icon name="compass" size={30} strokeWidth={1.2} /></div>
        )}
      </div>

      <div className={styles.body}>
        <h3 className={styles.name}>{place.name}</h3>
        {place.description && (
          <p className={styles.desc}>{place.description}</p>
        )}
        <span className={styles.cta}>Explore</span>
      </div>
    </Link>
  );
}
