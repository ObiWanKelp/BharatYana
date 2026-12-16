"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./DiscoveryEditor.module.css";
import Icon from "@/components/Icon";
import CategoryPicker from "@/components/categories/CategoryPicker";

/**
 * Lets an admin set a city's / attraction's category and map location.
 * Location is typed as "lat, lng" (what Google Maps copies when you
 * right-click a spot).
 */
export default function DiscoveryEditor({ placeId, subplaceId, attractionId, category, location, placeType, placeCategory }) {
  const router = useRouter();
  const [cat, setCat] = useState(category || "popular");
  const [type, setType] = useState(placeType || "area");
  const [kind, setKind] = useState(placeCategory || "none");
  const [coords, setCoords] = useState(location ? `${location.lat}, ${location.lng}` : "");
  const [state, setState] = useState({ saving: false, msg: "", error: "" });

  async function save(e) {
    e.preventDefault();
    const body = { subplaceId, attractionId, category: cat, placeCategory: kind || "none", ...(!attractionId && { placeType: type }) };
    if (coords.trim()) {
      const m = coords.match(/(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
      if (!m) {
        setState({ saving: false, msg: "", error: "Use the format: 26.91, 75.79" });
        return;
      }
      body.lat = Number(m[1]);
      body.lng = Number(m[2]);
    }
    setState({ saving: true, msg: "", error: "" });
    const res = await fetch(`/api/admin/places/${placeId}/discovery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setState({ saving: false, msg: "Saved", error: "" });
      router.refresh();
    } else {
      setState({ saving: false, msg: "", error: data.message || "Couldn't save." });
    }
  }

  return (
    <form className={styles.form} onSubmit={save}>
      <div className={styles.row}>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className={styles[`c_${cat}`]}>
          <option value="popular">Popular</option>
          <option value="underrated">Underrated</option>
          <option value="rare">Rare</option>
        </select>
        <div className={styles.kind}>
          <CategoryPicker id={`kind-${attractionId || subplaceId}`} value={kind} onChange={setKind} allowNone />
        </div>
        {!attractionId && (
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Area or spot">
            <option value="area">Area (can contain places)</option>
            <option value="spot">Spot (tips only)</option>
          </select>
        )}
        <input
          value={coords}
          onChange={(e) => setCoords(e.target.value)}
          placeholder="lat, lng (e.g. 26.91, 75.79)"
          aria-label="Latitude and longitude"
          inputMode="decimal"
        />
        <button type="submit" className="btn btn-secondary" disabled={state.saving}>
          {state.saving ? "Saving…" : "Save"}
        </button>
      </div>
      {cat === "rare" && !coords.trim() && <p className={styles.hint}>Rare places need a location to appear as a hidden area on the map.</p>}
      {state.msg && <p className={styles.ok}><Icon name="check" size={13} /> {state.msg}</p>}
      {state.error && <p className={styles.err}>{state.error}</p>}
    </form>
  );
}
