// lib/places/placeCategories.js
//
// ── The list of place categories (cafe, beach, fort…) ──
//
// To add a category, add a line to PLACE_CATEGORIES below and redeploy:
//
//   { id: "rooftop", label: "Rooftop", icon: "🌇", group: "food" },
//
//   id     a short, unique, lowercase name (letters, numbers and "-" only).
//          It is what gets saved with each place, so never change or reuse
//          the id of a category that places already use; change the label
//          instead.
//   label  what people see.
//   icon   one emoji.
//   group  one of the GROUPS ids below; it decides where it is listed.
//
// Removing a category is safe: places that used it simply show no category
// until someone picks a new one.
//
// This is not the Popular / Underrated / Rare setting, which is separate.

export const GROUPS = [
  { id: "nature", label: "Nature" },
  { id: "heritage", label: "Heritage & faith" },
  { id: "food", label: "Food & drink" },
  { id: "shopping", label: "Shopping" },
  { id: "fun", label: "Things to do" },
  { id: "places", label: "Towns & stays" },
];

export const PLACE_CATEGORIES = [
  // Nature
  { id: "beach", label: "Beach", icon: "🏖️", group: "nature" },
  { id: "waterfall", label: "Waterfall", icon: "💦", group: "nature" },
  { id: "lake", label: "Lake", icon: "🏞️", group: "nature" },
  { id: "river-ghat", label: "River & ghat", icon: "🛶", group: "nature" },
  { id: "mountain", label: "Mountain & hill", icon: "⛰️", group: "nature" },
  { id: "viewpoint", label: "Viewpoint", icon: "🌄", group: "nature" },
  { id: "trek", label: "Trek & hike", icon: "🥾", group: "nature" },
  { id: "wildlife", label: "Wildlife & forest", icon: "🐅", group: "nature" },
  { id: "garden", label: "Park & garden", icon: "🌳", group: "nature" },
  { id: "cave", label: "Cave", icon: "🕳️", group: "nature" },
  { id: "island", label: "Island", icon: "🏝️", group: "nature" },
  { id: "desert", label: "Desert", icon: "🐪", group: "nature" },

  // Heritage & faith
  { id: "fort", label: "Fort", icon: "🏰", group: "heritage" },
  { id: "palace", label: "Palace", icon: "👑", group: "heritage" },
  { id: "monument", label: "Monument & ruins", icon: "🏛️", group: "heritage" },
  { id: "stepwell", label: "Stepwell", icon: "🪜", group: "heritage" },
  { id: "temple", label: "Temple", icon: "🛕", group: "heritage" },
  { id: "mosque", label: "Mosque & dargah", icon: "🕌", group: "heritage" },
  { id: "church", label: "Church", icon: "⛪", group: "heritage" },
  { id: "gurudwara", label: "Gurudwara", icon: "☬", group: "heritage" },
  { id: "monastery", label: "Monastery", icon: "☸️", group: "heritage" },
  { id: "museum", label: "Museum & gallery", icon: "🖼️", group: "heritage" },

  // Food & drink
  { id: "cafe", label: "Cafe", icon: "☕", group: "food" },
  { id: "restaurant", label: "Restaurant", icon: "🍽️", group: "food" },
  { id: "street-food", label: "Street food", icon: "🥟", group: "food" },
  { id: "dhaba", label: "Dhaba", icon: "🍛", group: "food" },
  { id: "sweets", label: "Sweets & bakery", icon: "🍮", group: "food" },
  { id: "bar", label: "Bar & brewery", icon: "🍺", group: "food" },

  // Shopping
  { id: "market", label: "Market & bazaar", icon: "🧺", group: "shopping" },
  { id: "mall", label: "Mall", icon: "🛍️", group: "shopping" },
  { id: "crafts", label: "Crafts & handloom", icon: "🧵", group: "shopping" },
  { id: "bookshop", label: "Bookshop", icon: "📚", group: "shopping" },

  // Things to do
  { id: "adventure", label: "Adventure sport", icon: "🪂", group: "fun" },
  { id: "nightlife", label: "Nightlife", icon: "🎶", group: "fun" },
  { id: "arts", label: "Arts & culture", icon: "🎭", group: "fun" },
  { id: "street-art", label: "Street art", icon: "🎨", group: "fun" },
  { id: "sports", label: "Stadium & sport", icon: "🏏", group: "fun" },
  { id: "wellness", label: "Yoga & wellness", icon: "🧘", group: "fun" },

  // Towns & stays
  { id: "city", label: "City", icon: "🏙️", group: "places" },
  { id: "hill-station", label: "Hill station", icon: "🚠", group: "places" },
  { id: "village", label: "Village", icon: "🏡", group: "places" },
  { id: "neighbourhood", label: "Neighbourhood", icon: "🏘️", group: "places" },
  { id: "stay", label: "Homestay & stay", icon: "🛏️", group: "places" },
];

// ── Helpers (no need to edit below) ──

const BY_ID = new Map(PLACE_CATEGORIES.map((c) => [c.id, c]));

/** The category for an id, or null if it isn't (or is no longer) in the list. */
export const placeCategory = (id) => (id && BY_ID.get(id)) || null;

export const isPlaceCategory = (id) => typeof id === "string" && BY_ID.has(id);

/** Categories grouped for pickers: [{ id, label, items: [...] }]. */
export function groupedCategories(list = PLACE_CATEGORIES) {
  return GROUPS.map((g) => ({ ...g, items: list.filter((c) => c.group === g.id) })).filter((g) => g.items.length);
}

/**
 * Does an item pass both filters? `filter` is "all" | "popular" |
 * "underrated" | "rare"; `type` is "all" or a category id. Locked rare
 * places carry no category (it could hint at what they are), so they only
 * show when no category is chosen.
 */
export function matchesFilters(item, filter = "all", type = "all") {
  if (filter !== "all" && item.category !== filter) return false;
  if (type !== "all" && item.placeCategory !== type) return false;
  return true;
}
