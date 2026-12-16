"use client";
// Category filter for server-rendered lists (state page, area page):
//
//   <FilterScope categories={items.map((i) => i.placeCategory)}>
//     <div className="grid-cards">
//       {items.map((i) => <FilterItem key={i.id} category={i.placeCategory}>…</FilterItem>)}
//     </div>
//   </FilterScope>
//
// The cards stay server-rendered; this only hides the ones that don't match.
import { createContext, useContext, useMemo, useState } from "react";
import TypeFilter from "./TypeFilter";
import { placeCategory } from "@/lib/places/placeCategories";
import styles from "./categories.module.css";

const Ctx = createContext("all");

export default function FilterScope({ categories = [], children, noun = "places" }) {
  const [type, setType] = useState("all");
  const counts = useMemo(() => {
    const c = {};
    for (const id of categories) if (placeCategory(id)) c[id] = (c[id] || 0) + 1;
    return c;
  }, [categories]);
  // Nothing to filter by yet: render the list untouched.
  if (Object.keys(counts).length === 0) return children;
  const label = placeCategory(type)?.label;
  return (
    <Ctx.Provider value={type}>
      <div className={styles.scopeBar}>
        <TypeFilter value={type} onChange={setType} counts={counts} />
        {label && (
          <span className={styles.scopeCount}>
            {counts[type] || 0} of {categories.length} {noun}
          </span>
        )}
      </div>
      {children}
      {label && !counts[type] && <p className={styles.scopeEmpty}>No {label.toLowerCase()} {noun} here yet.</p>}
    </Ctx.Provider>
  );
}

export function FilterItem({ category, children }) {
  const type = useContext(Ctx);
  if (type !== "all" && category !== type) return null;
  return children;
}
