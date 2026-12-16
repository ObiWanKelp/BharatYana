import Link from "next/link";
import Image from "next/image";
import styles from "./PlaceCard.module.css";

function tintFor(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return styles[`t${h % 4}`];
}

// A state tile. `count` is how many places travellers shared there; `children`
// (e.g. matched place names while searching) render under the description.
export default function PlaceCard({ place, name, count, children, priority = false }) {
  const photo = !!place.image;
  // Seeded states carry a filler "Explore X." line; skip it.
  const desc = place.description && !/^explore\b/i.test(place.description.trim()) ? place.description : null;
  return (
    <Link
      href={`/places/${place.slug}`}
      className={`${styles.card} ${photo ? styles.photo : tintFor(place.name)}`}
    >
      {photo && (
        <Image
          src={place.image}
          alt=""
          fill
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className={styles.image}
        />
      )}
      <div className={styles.top}>
        <h3 className={styles.name}>{name ?? place.name}</h3>
        {desc && <p className={styles.desc}>{desc}</p>}
        {children}
      </div>
      <div className={styles.bottom}>
        <span className={styles.count}>
          {count > 0 ? `${count} place${count === 1 ? "" : "s"} shared` : "Be the first to share"}
        </span>
        <span className={styles.go} aria-hidden>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 11 11 5M6 5h5v5" /></svg>
        </span>
      </div>
    </Link>
  );
}
