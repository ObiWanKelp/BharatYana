// components/geomap/tiles.js
//
// Where the street-level map gets its vector tiles, and the attribution that
// goes with them. This is the only file that knows about MapTiler.
//
// To move to Protomaps later: add a "protomaps" provider here (a `pmtiles://`
// or tile-URL source) and a matching layer list in brandStyle.js, since
// Protomaps uses its own schema rather than OpenMapTiles. Nothing else in the
// app needs to change.

const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY || "";

export const TILE_PROVIDER = {
  id: "maptiler",
  schema: "openmaptiles",
  hasKey: Boolean(MAPTILER_KEY),
  source: {
    type: "vector",
    url: `https://api.maptiler.com/tiles/v3/tiles.json?key=${MAPTILER_KEY}`,
  },
  // Shown in the attribution control (MapTiler requires both, with links).
  attribution:
    '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">© MapTiler</a> ' +
    '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>',
  // Free MapTiler plans must also show the logo, linked to maptiler.com.
  logo: { href: "https://www.maptiler.com", src: "https://api.maptiler.com/resources/logo.svg", alt: "MapTiler" },
};

/** Forward geocoding (search box on /recommend). Returns [] on any failure. */
export async function geocode(query, { proximity, signal } = {}) {
  if (!MAPTILER_KEY || !query.trim()) return [];
  const params = new URLSearchParams({
    key: MAPTILER_KEY,
    country: "in",
    language: "en",
    limit: "6",
    autocomplete: "true",
    // Roughly India, including the islands.
    bbox: "67.5,5.5,98.5,37.5",
  });
  if (proximity) params.set("proximity", `${proximity.lng},${proximity.lat}`);
  try {
    const res = await fetch(
      `https://api.maptiler.com/geocoding/${encodeURIComponent(query.trim())}.json?${params}`,
      { signal },
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.features || []).map((f) => ({
      id: f.id,
      name: f.text || f.place_name,
      context: (f.place_name || "").split(",").slice(1, 3).join(",").trim(),
      lng: f.center[0],
      lat: f.center[1],
      bbox: f.bbox || null,
    }));
  } catch {
    return [];
  }
}
