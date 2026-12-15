"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CldUploadWidget } from "next-cloudinary";
import IndiaMap from "@/components/map/IndiaMap";
import { loadTopo, stateFromTopo, fitProjection, geoPath, districtLabels, districtFits } from "@/components/map/geo";
import Icon from "@/components/Icon";
import { geoContains } from "d3-geo";
import { parseCoords } from "@/components/DiscoveryFields";
import styles from "./RecommendWizard.module.css";

const W = 640;
const H = 520;

const CATS = [
  { id: "popular", label: "Popular", hint: "Well known, worth it anyway" },
  { id: "underrated", label: "Underrated", hint: "Deserves more visitors" },
  { id: "rare", label: "Rare", hint: "Fragile or secret; contributors only" },
];

function km(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/**
 * Recommend a place from anywhere: pick the state on the map, drop a pin,
 * then say whether it sits inside an existing area or stands on its own.
 */
export default function RecommendWizard({ states, viewer }) {
  const [step, setStep] = useState(1);
  const [mapSlug, setMapSlug] = useState(null);
  const [pin, setPin] = useState(null);
  const [explorer, setExplorer] = useState(null);
  const [parent, setParent] = useState(""); // "" = on its own, else area id
  const [form, setForm] = useState({ name: "", description: "", category: "popular", placeType: "", image: "" });
  const [status, setStatus] = useState({ busy: false, error: "", done: false });

  const state = mapSlug ? states[mapSlug] : null;

  useEffect(() => {
    if (!mapSlug) return;
    setExplorer(null);
    fetch(`/api/map/${mapSlug}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setExplorer)
      .catch(() => setExplorer(null));
  }, [mapSlug]);

  // Areas a new place could sit inside, nearest to the pin first.
  const areas = useMemo(() => {
    const list = (explorer?.items || []).filter((i) => i.kind === "city" && !i.locked && i.placeType !== "spot");
    if (!pin) return list.slice(0, 8);
    return list
      .map((a) => ({ ...a, dist: a.location ? km(pin, a.location) : null }))
      .sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9))
      .slice(0, 8);
  }, [explorer, pin]);

  useEffect(() => {
    // Suggest the nearest area when the pin is within 25 km of it.
    if (pin && areas[0]?.dist != null && areas[0].dist < 25) setParent(areas[0].id);
  }, [pin, areas]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (!parent && !form.placeType) {
      setStatus({ busy: false, error: "Choose whether it's an area or a single spot.", done: false });
      return;
    }
    setStatus({ busy: true, error: "", done: false });
    const common = {
      name: form.name,
      description: form.description || undefined,
      image: form.image || undefined,
      category: form.category,
      ...(pin && { lat: Number(pin.lat.toFixed(5)), lng: Number(pin.lng.toFixed(5)) }),
    };
    const url = parent
      ? `/api/places/${state.slug}/subplaces/${parent}/attractions`
      : "/api/places";
    const body = parent ? common : { ...common, stateSlug: state.slug, placeType: form.placeType };
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatus({ busy: false, error: data.message || "Couldn't submit. Please try again.", done: false });
      return;
    }
    setStatus({ busy: false, error: "", done: true });
    setStep(4);
  }

  function reset() {
    setStep(1);
    setMapSlug(null);
    setPin(null);
    setParent("");
    setForm({ name: "", description: "", category: "popular", placeType: "", image: "" });
    setStatus({ busy: false, error: "", done: false });
  }

  return (
    <div className={styles.wrap}>
      <ol className={styles.steps}>
        {["State", "Pin", "Details", "Done"].map((label, i) => (
          <li key={label} className={step === i + 1 ? styles.stepOn : step > i + 1 ? styles.stepDone : ""}>
            <span>{step > i + 1 ? <Icon name="check" size={12} /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <div className={styles.stage}>
          <h2 className={styles.h2}>Which state is it in?</h2>
          <p className={styles.muted}>Click a state on the map.</p>
          <div className={styles.indiaMap}>
            <IndiaMap
              states={states}
              filter="all"
              selected={mapSlug}
              onSelect={(slug) => {
                if (!states[slug]) return;
                setMapSlug(slug);
                setPin(null);
                setStep(2);
              }}
            />
          </div>
        </div>
      )}

      {step === 2 && state && (
        <div className={styles.stage}>
          <h2 className={styles.h2}>Drop a pin in {state.name}</h2>
          <p className={styles.muted}>
            Click roughly where it is. For rare places, only a rough area is ever shown to others.
          </p>
          <PinMap mapSlug={mapSlug} pin={pin} onPin={setPin} areas={areas} />
          <CoordsInput pin={pin} onPin={setPin} />
          <div className={styles.row}>
            <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
            <span className={styles.spacer} />
            <button type="button" className="btn btn-ghost" onClick={() => { setPin(null); setStep(3); }}>
              Skip, I don&apos;t know exactly
            </button>
            <button type="button" className="btn btn-primary" disabled={!pin} onClick={() => setStep(3)}>
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 3 && state && (
        <form className={styles.stage} onSubmit={submit}>
          <h2 className={styles.h2}>Tell travellers about it</h2>
          <p className={styles.muted}>
            {state.name}
            {pin ? ` · pinned at ${pin.lat.toFixed(3)}, ${pin.lng.toFixed(3)}` : " · no pin"}
          </p>

          <fieldset className={styles.field}>
            <legend>Where does it belong?</legend>
            <div className={styles.options}>
              {areas.map((a) => (
                <label key={a.id} className={`${styles.opt} ${parent === a.id ? styles.optOn : ""}`}>
                  <input type="radio" name="parent" checked={parent === a.id} onChange={() => setParent(a.id)} />
                  <strong>Inside {a.name}</strong>
                  <span>{a.dist != null ? `${Math.round(a.dist)} km from your pin` : "A place within this area"}</span>
                </label>
              ))}
              <label className={`${styles.opt} ${parent === "" ? styles.optOn : ""}`}>
                <input type="radio" name="parent" checked={parent === ""} onChange={() => setParent("")} />
                <strong>On its own in {state.name}</strong>
                <span>A new city, town, region or a standalone spot</span>
              </label>
            </div>
          </fieldset>

          {parent === "" && (
            <fieldset className={styles.field}>
              <legend>Is it an area or a single spot?</legend>
              <div className={styles.options2}>
                {[
                  { id: "area", label: "An area", hint: "City, town, village, region or island" },
                  { id: "spot", label: "A single spot", hint: "Beach, cafe, temple, viewpoint or shop" },
                ].map((t) => (
                  <label key={t.id} className={`${styles.opt} ${form.placeType === t.id ? styles.optOn : ""}`}>
                    <input type="radio" name="type" checked={form.placeType === t.id} onChange={() => set("placeType")(t.id)} />
                    <strong>{t.label}</strong>
                    <span>{t.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <label className={styles.field}>
            <span className={styles.label}>Name</span>
            <input value={form.name} onChange={(e) => set("name")(e.target.value)} required minLength={2} maxLength={100} placeholder="e.g. Radhanagar Beach" />
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Why should people go?</span>
            <textarea value={form.description} onChange={(e) => set("description")(e.target.value)} maxLength={1000} rows={3} placeholder="What makes it special, the best time to go, how to get there…" />
          </label>

          <fieldset className={styles.field}>
            <legend>How well known is it?</legend>
            <div className={styles.options3}>
              {CATS.map((c) => (
                <label key={c.id} className={`${styles.opt} ${styles[`c_${c.id}`]} ${form.category === c.id ? styles.optOn : ""}`}>
                  <input type="radio" name="cat" checked={form.category === c.id} onChange={() => set("category")(c.id)} />
                  <strong>{c.label}</strong>
                  <span>{c.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className={styles.field}>
            <span className={styles.label}>Photo (optional)</span>
            <CldUploadWidget
              uploadPreset="truly-indian"
              options={{ maxFiles: 1, multiple: false, resourceType: "image", clientAllowedFormats: ["jpg", "jpeg", "png", "webp"], maxFileSize: 8_000_000 }}
              onSuccess={(r) => set("image")(r.info.secure_url)}
            >
              {({ open }) => (
                <div className={`${styles.upload} ${form.image ? styles.uploadFull : ""}`}>
                  {form.image ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={form.image} alt="Your photo" />
                      <button type="button" className={styles.uploadChange} onClick={() => open()}>Change photo</button>
                    </>
                  ) : (
                    <button type="button" className={styles.uploadBtn} onClick={() => open()}>
                      <Icon name="camera" size={18} /> Add a photo
                    </button>
                  )}
                </div>
              )}
            </CldUploadWidget>
          </div>

          {status.error && <p className={styles.error}>{status.error}</p>}
          <div className={styles.row}>
            <button type="button" className="btn btn-ghost" onClick={() => setStep(2)}>Back</button>
            <span className={styles.spacer} />
            <button type="submit" className="btn btn-primary" disabled={status.busy}>
              {status.busy ? "Submitting…" : "Submit for review"}
            </button>
          </div>
        </form>
      )}

      {step === 4 && (
        <div className={`${styles.stage} ${styles.done}`}>
          <span className={styles.doneIcon}><Icon name="check" size={28} /></span>
          <h2 className={styles.h2}>Thanks, it&apos;s with our reviewers</h2>
          <p className={styles.muted}>Once an admin approves it, it shows up on the map with your name on it.</p>
          {!viewer.rareUnlocked && (
            <p className={styles.progressNote}>
              Each approved recommendation counts towards unlocking rare places ({viewer.contributions} of {viewer.required} so far).
            </p>
          )}
          <div className={styles.row} style={{ justifyContent: "center" }}>
            <button type="button" className="btn btn-primary" onClick={reset}>Recommend another</button>
            <Link href="/" className="btn btn-ghost">Back to the map</Link>
          </div>
        </div>
      )}
    </div>
  );
}

/** Typed or pasted "lat, lng" as an alternative to clicking the map. */
function CoordsInput({ pin, onPin }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  function apply(value) {
    setText(value);
    if (!value.trim()) return setError("");
    const c = parseCoords(value);
    if (!c) return setError("Use the format 11.9843, 92.9511 (latitude, then longitude).");
    if (c.lat < 6 || c.lat > 37.5 || c.lng < 68 || c.lng > 97.5) {
      return setError("Those coordinates aren't in India. Check you copied latitude first, then longitude.");
    }
    setError("");
    onPin(c);
  }

  return (
    <div className={styles.coords}>
      <label htmlFor="rw-coords">Or paste its coordinates</label>
      <input
        id="rw-coords"
        className="form-input"
        inputMode="decimal"
        placeholder="e.g. 11.9843, 92.9511"
        value={text}
        onChange={(e) => apply(e.target.value)}
      />
      {error ? (
        <p className={styles.coordsError}>{error}</p>
      ) : (
        <p className={styles.coordsHint}>
          <Icon name="pin" size={13} /> Tip: in Google Maps, right-click the spot (or long-press on your phone) and
          tap the numbers at the top to copy them.
          {pin && text && " Pin placed."}
        </p>
      )}
    </div>
  );
}

/** State map where clicking drops a pin (lat/lng via projection.invert). */
function PinMap({ mapSlug, pin, onPin, areas }) {
  const [geo, setGeo] = useState(null);
  const svgRef = useRef(null);
  useEffect(() => {
    loadTopo(`/maps/states/${mapSlug}.json`).then((t) => setGeo(stateFromTopo(t)));
  }, [mapSlug]);

  const { projection, outline, districts, labels } = useMemo(() => {
    if (!geo) return {};
    const p = fitProjection(geo.outline, W, H, 24);
    const path = geoPath(p);
    return {
      projection: p,
      outline: path(geo.outline),
      districts: geo.districts.features.map((f) => path(f)),
      labels: districtLabels(geo.districts.features, p).filter((l) => districtFits(l, 1)),
    };
  }, [geo]);

  function click(e) {
    if (!projection) return;
    const pt = svgRef.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const { x, y } = pt.matrixTransform(svgRef.current.getScreenCTM().inverse());
    const [lng, lat] = projection.invert([x, y]);
    onPin({ lat, lng });
  }

  const pinXY = pin && projection ? projection([pin.lng, pin.lat]) : null;
  const outside = pin && geo && !geoContains(geo.outline, [pin.lng, pin.lat]);

  return (
    <div className={styles.pinMap}>
      {!geo && <div className={styles.loading}>Loading map…</div>}
      {geo && (
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} onClick={click} className={styles.pinSvg}>
          <path d={outline} className={styles.stateFill} />
          {districts.map((d, i) => <path key={i} d={d} className={styles.district} />)}
          <path d={outline} className={styles.stateLine} />
          {labels.map((l) => (
            <text key={l.name} x={l.x} y={l.y} className={styles.districtLabel} textAnchor="middle" dominantBaseline="central">
              {l.name}
            </text>
          ))}
          {areas.filter((a) => a.location).map((a) => {
            const [x, y] = projection([a.location.lng, a.location.lat]);
            return (
              <g key={a.id} className={styles.area} transform={`translate(${x},${y})`}>
                <circle r={3.5} />
                <text x={7} y={4}>{a.name}</text>
              </g>
            );
          })}
          {pinXY && (
            <g transform={`translate(${pinXY[0]},${pinXY[1]})`} className={styles.pin}>
              <path d="M0,0 C-7,-9 -11,-14 -11,-20 A11,11 0 1 1 11,-20 C11,-14 7,-9 0,0 Z" />
              <circle cy={-20} r={4} fill="#fff" />
            </g>
          )}
        </svg>
      )}
      {outside && <p className={styles.outside}>That point is outside this state. Double-check the coordinates.</p>}
    </div>
  );
}
