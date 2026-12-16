import { isPlaceCategory } from "./placeCategories.js";

/** Values for the edit dialog (only rendered for the author or an admin). */
export function editInitial(item) {
  const c = item.location?.coordinates;
  return {
    name: item.name,
    description: item.description || "",
    image: item.image || "",
    placeCategory: isPlaceCategory(item.placeCategory) ? item.placeCategory : "",
    category: item.category || "popular",
    lat: c?.length === 2 ? c[1] : "",
    lng: c?.length === 2 ? c[0] : "",
    placeType: item.placeType || "area",
    status: item.status,
  };
}
