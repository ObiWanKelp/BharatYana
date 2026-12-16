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

// 3. Street-level overlay (MapLibre). Built from DataMeet's full-detail
// state boundaries (States/Admin2.shp in github.com/datameet/maps, MIT),
// which include every island of Lakshadweep and Andaman & Nicobar.
//
//   git clone --depth 1 https://github.com/datameet/maps /tmp/datameet-maps
//   DATAMEET_MAPS=/tmp/datameet-maps node scripts/build-maps.mjs
//
// Two files: a light one for country/state zoom, and a detailed one that the
// map loads only once someone zooms in past state level. Douglas-Peucker
// (dp) keeps every small island; the default method collapses some.
const datameet = process.env.DATAMEET_MAPS;
if (datameet) {
  const shp = path.join(datameet, "States/Admin2.shp");
  // DataMeet names -> our map slugs (from the files above).
  const fix = `-each "slug=ST_NM.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,''), ` +
    `slug=slug==='andaman-and-nicobar'?'andaman-and-nicobar-islands':slug, name=ST_NM.replace(/&/g,'and')" -filter-fields name,slug`;
  const shpInput = {};
  for (const ext of ["shp", "shx", "dbf", "prj"]) {
    shpInput[`Admin2.${ext}`] = fs.readFileSync(shp.replace(/shp$/, ext));
  }
  for (const [file, interval] of [
    ["india-boundaries.json", 500],
    ["india-boundaries-detail.json", 10],
  ]) {
    const json = await run(
      `-i Admin2.shp -rename-layers states ${fix} -simplify dp interval=${interval} keep-shapes ` +
        `-o format=topojson quantization=1e6 out.json`,
      shpInput,
    );
    const slugs = JSON.parse(json).objects.states.geometries.map((g) => g.properties.slug);
    const missing = names.map(slugify).filter((s) => !slugs.includes(s));
    if (missing.length) throw new Error(`${file}: no boundary for ${missing.join(", ")}`);
    fs.writeFileSync(path.join(outDir, file), json);
    console.log(`${file} ${(json.length / 1024).toFixed(0)} KB`);
  }
} else {
  console.log("DATAMEET_MAPS not set: kept the existing india-boundaries*.json");
}

const sizes = fs
  .readdirSync(statesDir)
  .reduce((n, f) => n + fs.statSync(path.join(statesDir, f)).size, 0);
console.log(
  `india-states.json ${(fs.statSync(path.join(outDir, "india-states.json")).size / 1024).toFixed(0)} KB, ` +
    `${names.length} state files ${(sizes / 1024).toFixed(0)} KB total`,
);
