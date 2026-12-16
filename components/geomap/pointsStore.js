// Client-side store for /api/map/points that loads places by viewport.
//
// The map asks for the area in view (plus a margin) and merges what comes
// back by id. Areas it has already loaded are remembered, so panning around
// inside them costs nothing, and a view wider than WIDE_DEG loads the whole
// country once. The server only ever filters on the point a visitor may see
// (the blurred area for locked rare places), so this can't reveal more than
// the full list would.

const WIDE_DEG = 14; // views wider than this load everything
const PAD = 0.5; // margin around the view, as a fraction of its size
const INDIA = [60, 0, 100, 40]; // never ask for more than this

let store = fresh(null);

function fresh(key) {
  return { key, items: new Map(), boxes: [], all: false, rareRadiusKm: undefined, pending: new Map() };
}

const contains = (c, b) => c[0] <= b[0] && c[1] <= b[1] && c[2] >= b[2] && c[3] >= b[3];

function padded([w, s, e, n]) {
  const dx = (e - w) * PAD;
  const dy = (n - s) * PAD;
  // Round outwards so the box we record is never smaller than the one asked for.
  return [
    Math.floor(Math.max(INDIA[0], w - dx) * 100) / 100,
    Math.floor(Math.max(INDIA[1], s - dy) * 100) / 100,
    Math.ceil(Math.min(INDIA[2], e + dx) * 100) / 100,
    Math.ceil(Math.min(INDIA[3], n + dy) * 100) / 100,
  ];
}

/** Reset the store when who is looking changes (rare places may unlock). */
export function setViewer(viewer) {
  const key = `${!!viewer?.loggedIn}:${!!viewer?.rareUnlocked}`;
  if (store.key !== key) store = fresh(key);
}

export function snapshot() {
  return { items: [...store.items.values()], rareRadiusKm: store.rareRadiusKm };
}

export const hasAny = () => store.all || store.boxes.length > 0;

/**
 * Make sure everything inside `view` ([w,s,e,n], or null for all of India)
 * is loaded. Resolves true if new data arrived.
 */
export async function loadView(view) {
  if (store.all) return false;
  if (view && store.boxes.some((c) => contains(c, view))) return false;

  const box = view && view[2] - view[0] < WIDE_DEG ? padded(view) : null;
  const url = box ? `/api/map/points?bbox=${box.join(",")}` : "/api/map/points";
  const mine = store;
  if (!mine.pending.has(url)) {
    mine.pending.set(
      url,
      fetch(url, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("points"))))
        .finally(() => mine.pending.delete(url)),
    );
  }
  const d = await mine.pending.get(url);
  if (mine !== store) return false; // the viewer changed meanwhile
  for (const it of d.items || []) store.items.set(it.id, it);
  store.rareRadiusKm = d.rareRadiusKm;
  if (box) store.boxes.push(box);
  else store.all = true;
  return true;
}
