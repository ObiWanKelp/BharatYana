// scripts/build-maps.mjs
//
// Builds the static map files the site loads from /public/maps.
//
//   node scripts/build-maps.mjs
//
// Source: scripts/map-src/india-2011-districts.topo.json
//   from github.com/udit-001/india-maps-data (derived from DataMeet,
//   CC BY 2.5 IN). It draws India's boundaries as officially depicted
//   by the Government of India, including the whole of Jammu & Kashmir
//   and Ladakh. Do not swap in a generic world-map source: most of those
//   show different boundaries, which is not acceptable for an Indian site.
//
// Outputs:
//   public/maps/india-states.json      all states/UTs, low-poly simplified
//   public/maps/states/<slug>.json     one state: outline + districts
//   public/maps/india-boundaries.json  states in more detail, drawn over the
//                                      street-level MapLibre map
import fs from "node:fs";
import path from "node:path";
import mapshaper from "mapshaper";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = path.join(root, "scripts/map-src/india-2011-districts.topo.json");
const outDir = path.join(root, "public/maps");
const statesDir = path.join(outDir, "states");
fs.mkdirSync(statesDir, { recursive: true });

export const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

async function run(cmd, input) {
  const out = await mapshaper.applyCommands(cmd, input);
  return Object.values(out)[0];
}

const topo = fs.readFileSync(src, "utf8");
const input = { "in.json": topo };

// 1. Country map: states only, heavily simplified for the faceted look.
const statesJson = await run(
  `-i in.json -target states ` +
    `-each "name=st_nm, slug=st_nm.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,''), code=st_code" ` +
    `-filter-fields name,slug,code ` +
    `-simplify 20% keep-shapes ` +
    `-o format=topojson quantization=1e5 out.json`,
  input,
);
fs.writeFileSync(path.join(outDir, "india-states.json"), statesJson);

// 2. One file per state: district shapes (outline is derived client-side by merging).
const names = JSON.parse(topo).objects.states.geometries.map((g) => g.properties.st_nm);
for (const name of names) {
  const slug = slugify(name);
  const json = await run(
    `-i in.json -target districts ` +
      `-filter "st_nm === '${name}'" ` +
      `-each "name=district" -filter-fields name ` +
      `-simplify 12% keep-shapes ` +
      `-o format=topojson quantization=1e5 out.json`,
    input,
  );
  fs.writeFileSync(path.join(statesDir, `${slug}.json`), json);
}

// 3. Street-level overlay: the same states at the source's full detail (no
// simplification), because MapLibre can zoom right in. Loaded only when the
// deep-zoom map opens. ~14 KB gzipped.
const detailJson = await run(
  `-i in.json -target states ` +
    `-each "name=st_nm, slug=st_nm.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'')" ` +
    `-filter-fields name,slug ` +
    `-o format=topojson quantization=1e6 out.json`,
  input,
);
fs.writeFileSync(path.join(outDir, "india-boundaries.json"), detailJson);

const sizes = fs
  .readdirSync(statesDir)
  .reduce((n, f) => n + fs.statSync(path.join(statesDir, f)).size, 0);
console.log(
  `india-states.json ${(fs.statSync(path.join(outDir, "india-states.json")).size / 1024).toFixed(0)} KB, ` +
    `${names.length} state files ${(sizes / 1024).toFixed(0)} KB total`,
);
