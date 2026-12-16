// Matching cameras between the d3 India map (geoMercator in an SVG viewBox)
// and MapLibre (Web Mercator, 512 px tiles). Both are spherical Mercator, so
// a d3 scale converts straight into a MapLibre zoom.

/** MapLibre { center, zoom } that shows exactly what the d3 map shows. */
export function cameraFromProjection(projection, { W, H, width, height }) {
  const k = Math.min(width / W, height / H); // SVG is drawn with "meet"
  const pxPerRadian = projection.scale() * k;
  const zoom = Math.log2((2 * Math.PI * pxPerRadian) / 512);
  const center = projection.invert([W / 2, H / 2]);
  return { center, zoom };
}
