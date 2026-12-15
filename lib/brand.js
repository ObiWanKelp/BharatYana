// lib/brand.js
// The site's name in one place. To rename, change these and the logo follows.
export const BRAND = {
  name: "BharatYana",
  // The logo shows `first` in ink and `second` in the accent colour.
  first: "Bharat",
  second: "Yana",
  tagline: "Discover India's hidden gems",
};

/** "Page — BharatYana" */
export const titled = (page) => `${page} — ${BRAND.name}`;
