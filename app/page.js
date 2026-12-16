import { Suspense } from "react";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { getViewer, publicViewer } from "@/lib/places/visibility";
import { getIndiaOverview } from "@/lib/places/mapData";
import HomeExplorer from "@/components/map/HomeExplorer";
import PlaceSearch from "@/components/PlaceSearch";
import NearYou from "@/components/nearby/NearYou";
import styles from "./page.module.css";
import DeletedNotice from "@/components/account/DeletedNotice";

// Personalised (rare places depend on who is looking), so render per request.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  await connectDB();
  const viewer = await getViewer();

  const [overview, raw] = await Promise.all([
    getIndiaOverview(viewer),
    Place.find({ status: "approved" }).select("name slug image description").sort({ name: 1 }).lean(),
  ]);

  // Existing search + state browser, kept below the map. Cities are fed from the
  // visibility-filtered overview so locked rare places never appear in search.
  const citiesByState = {};
  for (const c of overview.searchable) {
    (citiesByState[c.stateSlug] ||= []).push({
      _id: c.id,
      name: c.name,
      description: c.description,
      placeCategory: c.placeCategory,
    });
  }
  const places = raw.map((p) => ({
    _id: p._id.toString(),
    name: p.name,
    slug: p.slug,
    image: p.image || null,
    description: p.description || null,
    subplaces: citiesByState[p.slug] || [],
  }));

  return (
    <>
      <Suspense>
        <DeletedNotice />
      </Suspense>
      <Suspense>
        <HomeExplorer
          initial={{
            states: overview.states,
            places: overview.places,
            markers: overview.markers,
            viewer: publicViewer(viewer),
          }}
        />
      </Suspense>

      <NearYou />

      <section className={styles.browse} id="places">
        <PlaceSearch places={places} />
      </section>
    </>
  );
}
