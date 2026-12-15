import Icon from "@/components/Icon";
import styles from "./Badges.module.css";

const ICONS = {
  "first-step": "plus", "rare-seeker": "lock", "gem-hunter": "star", explorer: "compass",
  wanderer: "compass", "all-india": "compass", northeast: "mountain", "tip-giver": "comment", photographer: "camera",
};

/** Badge grid: earned badges in colour, the rest greyed with progress. */
export default function Badges({ badges }) {
  return (
    <ul className={styles.grid}>
      {badges.map((b) => (
        <li key={b.id} className={`${styles.badge} ${b.earned ? styles.earned : ""}`} title={b.description}>
          <span className={styles.icon}>
            <Icon name={ICONS[b.id] || "star"} size={20} />
          </span>
          <span className={styles.title}>{b.title}</span>
          <span className={styles.desc}>{b.description}</span>
          {!b.earned && (
            <span className={styles.bar} aria-label={`${b.value} of ${b.goal}`}>
              <span style={{ width: `${(b.value / b.goal) * 100}%` }} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
