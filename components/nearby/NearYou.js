"use client";
import { useState } from "react";
import Icon from "@/components/Icon";
import NearbyList, { summarise } from "./NearbyList";
import styles from "./Nearby.module.css";

/** Homepage "Near you": asks for the browser location only when clicked. */
export default function NearYou() {
  const [state, setState] = useState({ status: "idle" });

  function locate() {
    if (!navigator.geolocation) {
      setState({ status: "error", message: "Your browser can't share a location." });
      return;
    }
    setState({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(`/api/nearby?lat=${latitude.toFixed(3)}&lng=${longitude.toFixed(3)}`);
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || "Could not load nearby places.");
          setState({ status: "done", data });
        } catch (e) {
          setState({ status: "error", message: e.message });
        }
      },
      (err) =>
        setState({
          status: "error",
          message:
            err.code === 1
              ? "Location is blocked. Allow it in your browser settings to see places near you."
              : "Couldn't get your location. Try again in a moment.",
        }),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 },
    );
  }

  const d = state.data;
  return (
    <section className={styles.nearYou}>
      <div className={styles.nearHead}>
        <div>
          <h2 className={styles.heading}>Near you</h2>
          <p className={styles.sub}>
            {state.status === "done"
              ? d.outside
                ? "You seem to be outside India right now."
                : d.total === 0
                  ? "Nothing shared within 150 km yet. Be the first to recommend somewhere."
                  : `Within ${d.radiusKm} km: ${summarise(d.counts)}.`
              : "See what travellers have shared around where you are. Your location isn't saved."}
          </p>
        </div>
        {state.status !== "done" && (
          <button type="button" className="btn btn-secondary" onClick={locate} disabled={state.status === "locating"}>
            <Icon name="locate" size={16} />
            {state.status === "locating" ? "Finding you…" : "Show places near me"}
          </button>
        )}
      </div>
      {state.status === "error" && <p className={styles.error}>{state.message}</p>}
      {state.status === "done" && d.items.length > 0 && <NearbyList items={d.items} />}
    </section>
  );
}
