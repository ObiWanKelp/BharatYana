// scripts/check-rare-privacy.mjs
//
// Checks, against a running server, that the map endpoints never send a
// locked rare place's real location, name or link. Run it signed out (the
// default) so every rare place is locked:
//
//   node scripts/check-rare-privacy.mjs http://localhost:3000
//
// A locked item may only carry these fields:
const ALLOWED = new Set(["kind", "locked", "category", "id", "stateName", "stateSlug", "approx", "mapSlug", "tipCount"]);

const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const get = async (path) => {
  const res = await fetch(base + path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
};

const problems = [];
let locked = 0;
function walk(node, path) {
  if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`));
  if (!node || typeof node !== "object") return;
  if (node.locked === true) {
    locked++;
    const extra = Object.keys(node).filter((k) => !ALLOWED.has(k));
    if (extra.length) problems.push(`${path}: locked item exposes ${extra.join(", ")}`);
    if (node.category !== "rare") problems.push(`${path}: locked item is not rare`);
  }
  for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
}

const overview = await get("/api/map");
walk(overview, "/api/map");
const all = await get("/api/map/points");
walk(all, "/api/map/points");
let endpoints = 2;
for (const slug of Object.keys(overview.states || {})) {
  walk(await get(`/api/map/${slug}`), `/api/map/${slug}`);
  endpoints++;
}

// Viewport loading (?bbox=) must pick places by the point the visitor may
// see (the blurred area for locked ones), never by the real spot: every
// item returned must have its visible point inside the box, and each locked
// place must turn up in a small box around its blurred area.
const visible = (it) => (it.locked ? it.approx : it.location);
const inBox = ([w, s, e, n], p) => p && p.lat >= s && p.lat <= n && p.lng >= w && p.lng <= e;
const boxes = [
  [68, 6, 83, 22],
  [83, 6, 98, 22],
  [68, 22, 83, 37],
  [83, 22, 98, 37],
];
for (const it of all.items.filter((i) => i.locked)) {
  const { lat, lng } = it.approx;
  boxes.push([lng - 0.01, lat - 0.01, lng + 0.01, lat + 0.01]);
}
for (const box of boxes) {
  const path = `/api/map/points?bbox=${box.join(",")}`;
  const res = await get(path);
  walk(res, path);
  endpoints++;
  for (const it of res.items) {
    if (!inBox(box, visible(it))) problems.push(`${path}: ${it.id} returned although its visible point is outside the box`);
  }
  const want = all.items.filter((it) => inBox(box, visible(it))).map((it) => it.id).sort();
  const got = res.items.map((it) => it.id).sort();
  if (want.join() !== got.join()) problems.push(`${path}: returned ${got.length} item(s), expected ${want.length}`);
}

if (problems.length) {
  console.error(`✗ ${problems.length} problem(s):\n` + problems.join("\n"));
  process.exit(1);
}
console.log(`✓ ${locked} locked rare item(s) checked across ${endpoints} requests; none expose more than state and blurred area.`);
