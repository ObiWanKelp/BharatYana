// scripts/seed-local.mjs
// Fills a LOCAL development database with every state/UT and a few sample
// places so the map can be tried out. Refuses to run against anything that
// isn't localhost, so it can never touch the live database.
//
//   MONGO_URI=mongodb://localhost:27017/truly-indian-dev node scripts/seed-local.mjs
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const uri = process.env.MONGO_URI || "";
if (!/^mongodb:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(uri)) {
  console.error("Refusing to seed: MONGO_URI must point at localhost.");
  process.exit(1);
}

const { connectDB } = await import("../lib/db.js");
const { default: Place } = await import("../models/Place.js");
const { default: User } = await import("../models/User.js");
const { makeApproxLocation } = await import("../lib/places/approx.js");
const { STATE_CITIES } = await import("../lib/places/cities.js");

await connectDB();

const pretty = (slug) =>
  slug.split("-").map((w) => (w === "and" ? "and" : w[0].toUpperCase() + w.slice(1))).join(" ");

const author = await User.findOneAndUpdate(
  { email: "seed@example.com" },
  { name: "Seed Traveller", email: "seed@example.com", provider: "local" },
  { upsert: true, new: true },
);

const pt = (lat, lng) => ({ type: "Point", coordinates: [lng, lat] });
const img = (id) => `https://images.unsplash.com/${id}?w=800&q=70`;

const SAMPLES = {
  rajasthan: [
    { name: "Udaipur", category: "popular", lat: 24.59, lng: 73.71, description: "Lakes, palaces and rooftop sunsets.", attractions: [
      { name: "Bagore Ki Haveli", category: "popular", lat: 24.58, lng: 73.68, description: "18th-century haveli on Lake Pichola with an evening folk dance." },
      { name: "Sajjangarh Monsoon Palace", category: "underrated", lat: 24.593, lng: 73.64, description: "Hilltop palace with the best sunset view of the lakes." },
    ] },
    { name: "Bundi", category: "underrated", lat: 25.44, lng: 75.64, description: "Stepwells and blue lanes, without the crowds." },
    { name: "Khichan", category: "rare", lat: 27.13, lng: 72.42, description: "Where thousands of demoiselle cranes winter." },
  ],
  "himachal-pradesh": [
    { name: "Manali", category: "popular", lat: 32.24, lng: 77.19, description: "Gateway to the high passes." },
    { name: "Tirthan Valley", category: "underrated", lat: 31.64, lng: 77.44, description: "Trout streams and quiet homestays." },
  ],
  kerala: [{ name: "Munnar", category: "popular", lat: 10.09, lng: 77.06, description: "Rolling tea estates." }],
  meghalaya: [{ name: "Mawlynnong", category: "underrated", lat: 25.2, lng: 91.92, description: "Living root bridges and a spotless village." }],
  "andaman-and-nicobar-islands": [{ name: "Port Blair", category: "popular", lat: 11.62, lng: 92.73, description: "Capital of the islands." }],
};

for (const slug of Object.keys(STATE_CITIES)) {
  const subplaces = (SAMPLES[slug] || []).map((s) => {
    const location = pt(s.lat, s.lng);
    return {
      name: s.name, description: s.description, category: s.category, status: "approved",
      createdBy: author._id, location, approxLocation: makeApproxLocation(location),
      avgRating: 3.5 + Math.random() * 1.5, totalRatings: 1 + Math.floor(Math.random() * 30),
      attractions: (s.attractions || []).map((a) => {
        const l = pt(a.lat, a.lng);
        return { ...a, status: "approved", createdBy: author._id, location: l, approxLocation: makeApproxLocation(l), avgRating: 4.2, totalRatings: 7 };
      }),
    };
  });
  await Place.findOneAndUpdate(
    { slug },
    { name: pretty(slug), slug, status: "approved", description: `Explore ${pretty(slug)}.`, subplaces },
    { upsert: true },
  );
}

console.log("Seeded", Object.keys(STATE_CITIES).length, "states");
process.exit(0);
