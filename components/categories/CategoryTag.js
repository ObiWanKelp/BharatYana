// "☕ Cafe": shows a place's category, or nothing if it has none.
import { placeCategory } from "@/lib/places/placeCategories";
import styles from "./categories.module.css";

export default function CategoryTag({ id, size = "md", className = "" }) {
  const c = placeCategory(id);
  if (!c) return null;
  return (
    <span className={`${styles.tag} ${size === "sm" ? styles.tagSm : ""} ${className}`}>
      <span aria-hidden>{c.icon}</span> {c.label}
    </span>
  );
}
