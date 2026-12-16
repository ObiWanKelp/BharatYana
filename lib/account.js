import Place from "@/models/Place";
import { editInitial } from "@/lib/places/editInitial";

export async function getAccountDashboard(user) {
  const places = await Place.find({
    $or: [
      { "subplaces.createdBy": user.id },
      { "subplaces.favourites.user": user.id },
      { "subplaces.visits.user": user.id },
      { "subplaces.ratings.user": user.id },
      { "subplaces.comments.user": user.id },
      { "subplaces.attractions.createdBy": user.id },
      { "subplaces.attractions.favourites.user": user.id },
      { "subplaces.attractions.visits.user": user.id },
      { "subplaces.attractions.ratings.user": user.id },
      { "subplaces.attractions.comments.user": user.id },
    ],
  }).lean();

  const recommendations = [];
  const savedPlaces = [];
  const visitedPlaces = [];
  const ratings = [];
  const comments = [];

  for (const place of places) {
    for (const sub of place.subplaces || []) {
      if (sub.createdBy && String(sub.createdBy) === String(user.id)) {
        recommendations.push({
          place: place.name,
          placeSlug: place.slug,
          subplaceId: sub._id.toString(),
          name: sub.name,
          status: sub.status,
          initial: editInitial(sub),
        });
      }

      if (sub.favourites?.some((f) => String(f.user) === String(user.id))) {
        savedPlaces.push({
          place: place.name,
          placeSlug: place.slug,
          subplaceId: sub._id.toString(),
          name: sub.name,
          image: sub.image,
          avgRating: sub.avgRating,
        });
      }

      if (sub.visits?.some((v) => String(v.user) === String(user.id))) {
        visitedPlaces.push({
          place: place.name,
          placeSlug: place.slug,
          subplaceId: sub._id.toString(),
          name: sub.name,
          image: sub.image,
        });
      }

      const rating = sub.ratings?.find(
        (r) => String(r.user) === String(user.id),
      );
      if (rating) {
        ratings.push({
          place: place.name,
          placeSlug: place.slug,
          subplaceId: sub._id.toString(),
          name: sub.name,
          stars: rating.stars,
        });
      }

      for (const comment of sub.comments || []) {
        if (comment.deleted) continue;
        if (String(comment.user) === String(user.id)) {
          comments.push({
            place: place.name,
            placeSlug: place.slug,
            subplaceId: sub._id.toString(),
            name: sub.name,
            text: comment.text,
            createdAt: comment.createdAt,
          });
        }
      }

      // ── Attractions nested within this subplace ──
      for (const attraction of sub.attractions || []) {
        if (
          attraction.createdBy &&
          String(attraction.createdBy) === String(user.id)
        ) {
          recommendations.push({
            place: place.name,
            placeSlug: place.slug,
            cityName: sub.name,
            subplaceId: sub._id.toString(),
            attractionId: attraction._id.toString(),
            name: attraction.name,
            status: attraction.status,
            initial: editInitial(attraction),
          });
        }

        if (
          attraction.favourites?.some((f) => String(f.user) === String(user.id))
        ) {
          savedPlaces.push({
            place: place.name,
            placeSlug: place.slug,
            cityName: sub.name,
            subplaceId: sub._id.toString(),
            attractionId: attraction._id.toString(),
            name: attraction.name,
            image: attraction.image,
            avgRating: attraction.avgRating,
          });
        }

        if (
          attraction.visits?.some((v) => String(v.user) === String(user.id))
        ) {
          visitedPlaces.push({
            place: place.name,
            placeSlug: place.slug,
            cityName: sub.name,
            subplaceId: sub._id.toString(),
            attractionId: attraction._id.toString(),
            name: attraction.name,
            image: attraction.image,
          });
        }

        const attractionRating = attraction.ratings?.find(
          (r) => String(r.user) === String(user.id),
        );
        if (attractionRating) {
          ratings.push({
            place: place.name,
            placeSlug: place.slug,
            cityName: sub.name,
            subplaceId: sub._id.toString(),
            attractionId: attraction._id.toString(),
            name: attraction.name,
            stars: attractionRating.stars,
          });
        }

        for (const comment of attraction.comments || []) {
          if (comment.deleted) continue;
          if (String(comment.user) === String(user.id)) {
            comments.push({
              place: place.name,
              placeSlug: place.slug,
              cityName: sub.name,
              subplaceId: sub._id.toString(),
              attractionId: attraction._id.toString(),
              name: attraction.name,
              text: comment.text,
              createdAt: comment.createdAt,
            });
          }
        }
      }
    }
  }

  recommendations.sort((a, b) => {
    if (a.status === b.status) {
      return a.name.localeCompare(b.name);
    }
    if (a.status === "pending") return -1;
    if (b.status === "pending") return 1;
    return a.name.localeCompare(b.name);
  });

  savedPlaces.sort((a, b) => a.name.localeCompare(b.name));
  visitedPlaces.sort((a, b) => a.name.localeCompare(b.name));
  ratings.sort((a, b) => a.name.localeCompare(b.name));
  comments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return {
    activity: {
      saved: savedPlaces.length,
      visited: visitedPlaces.length,
      ratings: ratings.length,
      recommendations: recommendations.length,
      comments: comments.length,
    },
    recommendations,
    savedPlaces,
    visitedPlaces,
    ratings,
    comments,
  };
}
