// lib/places/approx.js (no app imports, so scripts can use it too)

/**
 * A random point 6–15 km from `point`, for the public "somewhere around here"
 * circle of a rare place. Call once when the exact location is set and store
 * the result; never recompute per request.
 */
export function makeApproxLocation(point) {
  const [lng, lat] = point.coordinates;
  const distanceKm = 6 + Math.random() * 9;
  const bearing = Math.random() * 2 * Math.PI;
  const dLat = (distanceKm / 111.32) * Math.cos(bearing);
  const dLng =
    (distanceKm / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.sin(bearing);
  const round = (n) => Math.round(n * 100) / 100; // ~1 km precision is plenty
  return { type: "Point", coordinates: [round(lng + dLng), round(lat + dLat)] };
}

