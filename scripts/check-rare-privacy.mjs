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
walk(await get("/api/map/points"), "/api/map/points");
for (const slug of Object.keys(overview.states || {})) {
  walk(await get(`/api/map/${slug}`), `/api/map/${slug}`);
}

if (problems.length) {
  console.error(`✗ ${problems.length} problem(s):\n` + problems.join("\n"));
  process.exit(1);
}
console.log(`✓ ${locked} locked rare item(s) checked across ${Object.keys(overview.states || {}).length + 2} endpoints; none expose more than state and blurred area.`);
