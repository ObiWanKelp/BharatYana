import { BRAND, titled } from "@/lib/brand";
import { redirect } from "next/navigation";
import Image from "next/image";
import { connectDB } from "@/lib/db";
import Place from "@/models/Place";
import { getCurrentUser, isAdmin } from "@/lib/getCurrentUser";
import ApproveButton from "./ApproveButton";
import RejectButton from "./RejectButton";
import ApproveAttractionButton from "./ApproveAttractionButton";
import RejectAttractionButton from "./RejectAttractionButton";
import DiscoveryEditor from "./DiscoveryEditor";
import ReportActions from "./ReportActions";
import RemovalActions from "./RemovalActions";
import { openRemovals } from "@/lib/places/removals";
import PhotoReviewActions from "./PhotoReviewActions";
import User from "@/models/User";
import Report from "@/models/Report";
import "@/models/User";
import styles from "./page.module.css";
import Icon from "@/components/Icon";
import ManagePlace from "@/components/manage/ManagePlace";
import { editInitial } from "@/lib/places/editInitial";

export const metadata = { title: titled("Admin Panel") };
export const revalidate = 0; // always fresh

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!(await isAdmin(user))) redirect("/");

  await connectDB();

  const raw = await Place.find({ status: "approved" }).lean();

  const groups = raw
    .map((place) => {
      const pendingSubplaces = (place.subplaces || [])
        .filter((sub) => sub.status === "pending")
        .map((sub) => ({
          type: "subplace",
          _id: sub._id.toString(),
          placeId: place._id.toString(),
          endpoint: `/api/places/${place.slug}/subplaces/${sub._id}`,
          initial: editInitial(sub),
          stateName: place.name,
          name: sub.name,
          image: sub.image,
          description: sub.description,
          category: sub.category || "popular",
            placeCategory: sub.placeCategory || null,
          placeType: sub.placeType || "area",
          location: sub.location?.coordinates?.length === 2
            ? { lat: sub.location.coordinates[1], lng: sub.location.coordinates[0] }
            : null,
        }));

      const pendingAttractions = (place.subplaces || [])
        .filter((sub) => sub.status === "approved")
        .flatMap((sub) =>
          (sub.attractions || [])
            .filter((attr) => attr.status === "pending")
            .map((attr) => ({
              type: "attraction",
              _id: attr._id.toString(),
              placeId: place._id.toString(),
              endpoint: `/api/places/${place.slug}/subplaces/${sub._id}/attractions/${attr._id}`,
              initial: editInitial(attr),
              subplaceId: sub._id.toString(),
              stateName: place.name,
              subplaceName: sub.name,
              name: attr.name,
              image: attr.image,
              description: attr.description,
          category: attr.category || "popular",
          placeCategory: attr.placeCategory || null,
          location: attr.location?.coordinates?.length === 2
            ? { lat: attr.location.coordinates[1], lng: attr.location.coordinates[0] }
            : null,
            })),
        );

      return {
        stateName: place.name,
        items: [...pendingSubplaces, ...pendingAttractions],
      };
    })
    .filter((group) => group.items.length > 0);

  // Approved cities/attractions, for setting map details after approval.
  const loc = (x) =>
    x.location?.coordinates?.length === 2
      ? { lat: x.location.coordinates[1], lng: x.location.coordinates[0] }
      : null;
  const mapItems = raw
    .map((place) => ({
      stateName: place.name,
      items: (place.subplaces || [])
        .filter((sub) => sub.status === "approved")
        .flatMap((sub) => [
          {
            key: sub._id.toString(),
            placeId: place._id.toString(),
            endpoint: `/api/places/${place.slug}/subplaces/${sub._id}`,
            initial: editInitial(sub),
            subplaceId: sub._id.toString(),
            name: sub.name,
            label: sub.placeType === "spot" ? "Spot" : "Area",
            placeType: sub.placeType || "area",
            category: sub.category || "popular",
            placeCategory: sub.placeCategory || null,
            location: loc(sub),
          },
          ...(sub.attractions || [])
            .filter((a) => a.status === "approved")
            .map((a) => ({
              key: a._id.toString(),
              placeId: place._id.toString(),
              endpoint: `/api/places/${place.slug}/subplaces/${sub._id}/attractions/${a._id}`,
              initial: editInitial(a),
              subplaceId: sub._id.toString(),
              attractionId: a._id.toString(),
              name: a.name,
              label: `Place in ${sub.name}`,
              category: a.category || "popular",
              placeCategory: a.placeCategory || null,
              location: loc(a),
            })),
        ]),
    }))
    .filter((g) => g.items.length > 0);
  const removals = await openRemovals();

  // Removed (rejected or deleted) places, so an admin can restore one.
  const removed = raw.flatMap((place) =>
    (place.subplaces || []).flatMap((sub) => [
      ...(sub.status === "rejected"
        ? [{ key: String(sub._id), name: sub.name, where: place.name, endpoint: `/api/places/${place.slug}/subplaces/${sub._id}`, initial: editInitial(sub), isAttraction: false }]
        : []),
      ...(sub.attractions || [])
        .filter((a) => a.status === "rejected")
        .map((a) => ({
          key: String(a._id),
          name: a.name,
          where: `${sub.name}, ${place.name}`,
          endpoint: `/api/places/${place.slug}/subplaces/${sub._id}/attractions/${a._id}`,
          initial: editInitial(a),
          isAttraction: true,
        })),
    ]),
  );

  // Open reports, one row per reported item (newest first).
  const openReports = await Report.find({ status: "open" })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate("reporter", "name")
    .populate("snapshot.author", "name")
    .lean();
  const placeById = new Map(raw.map((p) => [p._id.toString(), p]));
  const reportRows = [];
  const byTarget = new Map();
  for (const r of openReports) {
    const key = r.targetId.toString();
    if (byTarget.has(key)) {
      const row = byTarget.get(key);
      row.count += 1;
      if (!row.reasons.includes(r.reason)) row.reasons.push(r.reason);
      continue;
    }
    const place = r.place ? placeById.get(r.place.toString()) : null;
    const sub = r.subplace && place?.subplaces?.find((s) => s._id.toString() === r.subplace.toString());
    const att = r.attraction && sub?.attractions?.find((a) => a._id.toString() === r.attraction.toString());
    const row = {
      id: r._id.toString(),
      type: r.targetType,
      count: 1,
      reasons: [r.reason],
      note: r.note || "",
      text: r.snapshot?.text || "",
      url: r.snapshot?.url || "",
      author: r.snapshot?.author?.name || "Unknown",
      reporter: r.reporter?.name || "Someone",
      where:
        r.targetType === "avatar"
          ? "their profile"
          : [att?.name, sub?.name, place?.name].filter(Boolean).join(", ") || "A place",
      href:
        r.targetType === "avatar"
          ? `/travellers/${r.targetId}`
          : place && sub
            ? `/places/${place.slug}/${sub._id}${att ? `/${att._id}` : ""}`
            : null,
      date: new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    };
    byTarget.set(key, row);
    reportRows.push(row);
  }
  // Photos waiting for review (from accounts without approved contributions yet).
  const pendingPhotos = [];
  for (const place of raw) {
    for (const sub of place.subplaces || []) {
      const scan = (item, attraction) => {
        for (const ph of item.photos || []) {
          if (ph.status !== "pending") continue;
          pendingPhotos.push({
            key: ph._id.toString(),
            placeId: place._id.toString(),
            subplaceId: sub._id.toString(),
            attractionId: attraction ? attraction._id.toString() : undefined,
            photoId: ph._id.toString(),
            url: ph.url,
            by: ph.uploadedBy ? ph.uploadedBy.toString() : null,
            where: [attraction?.name, sub.name, place.name].filter(Boolean).join(", "),
            href: `/places/${place.slug}/${sub._id}${attraction ? `/${attraction._id}` : ""}`,
          });
        }
      };
      scan(sub);
      for (const a of sub.attractions || []) scan(a, a);
    }
  }
  const uploaderIds = [...new Set(pendingPhotos.map((p) => p.by).filter(Boolean))];
  const uploaders = new Map(
    (await User.find({ _id: { $in: uploaderIds } }).select("name").lean()).map((u) => [u._id.toString(), u.name]),
  );

  const REASON_LABEL = { spam: "Spam", offensive: "Offensive", wrong: "Wrong", privacy: "Privacy", other: "Other" };

  const missing = mapItems.reduce((n, g) => n + g.items.filter((i) => !i.location).length, 0);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Admin Panel</h1>
        <div className={styles.meta}>
          <span className={styles.badge}>Admin only</span>
          <span className={styles.count}>
            {groups.reduce((sum, g) => sum + g.items.length, 0)} pending item
            {groups.reduce((sum, g) => sum + g.items.length, 0) !== 1
              ? "s"
              : ""}
          </span>
        </div>
      </div>

      <section className={styles.stateGroup}>
        <h2 className={styles.stateGroupTitle}>
          Photos to review {pendingPhotos.length > 0 && <span className={styles.count}>({pendingPhotos.length})</span>}
        </h2>
        {pendingPhotos.length === 0 ? (
          <p className={styles.count}>No photos waiting.</p>
        ) : (
          <div className={styles.photoGrid}>
            {pendingPhotos.map((p) => (
              <article key={p.key} className={styles.photoCard}>
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={`Uploaded to ${p.where}`} className={styles.photoImg} />
                </a>
                <p className={styles.reportMeta}>
                  <a href={p.href} target="_blank" rel="noopener noreferrer">{p.where}</a>
                  <br />
                  by {uploaders.get(p.by) || "Unknown"}
                </p>
                <PhotoReviewActions
                  placeId={p.placeId}
                  subplaceId={p.subplaceId}
                  attractionId={p.attractionId}
                  photoId={p.photoId}
                />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className={styles.stateGroup}>
        <h2 className={styles.stateGroupTitle}>
          Removal requests {removals.length > 0 && <span className={styles.count}>({removals.length} open)</span>}
        </h2>
        {removals.length === 0 ? (
          <p className={styles.count}>No one has asked to remove a post.</p>
        ) : (
          <div className={styles.reports}>
            {removals.map((r) => (
              <article key={r._id} className={styles.report}>
                <div className={styles.reportMain}>
                  <p className={styles.reportMeta}>
                    <strong>{r.targetType === "photo" ? "Photo" : "Place"}</strong>:{" "}
                    {r.href ? <a href={r.href} target="_blank" rel="noopener noreferrer">{r.name}</a> : r.name}
                    {r.where ? ` · ${r.where}` : ""}
                    {" · "}asked by{" "}
                    {r.requester ? <a href={`/travellers/${r.requester._id}`} target="_blank" rel="noopener noreferrer">{r.requester.name}</a> : "a deleted account"}
                    {r.createdAt ? ` · ${new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                  </p>
                  {r.reason && <blockquote className={styles.reportText}>{r.reason}</blockquote>}
                  {r.othersInside > 0 && (
                    <p className={styles.reportReasons}>
                      <em>
                        Removing it also hides {r.othersInside} place{r.othersInside > 1 ? "s" : ""} other people added inside it.
                      </em>
                    </p>
                  )}
                  {r.url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.url} alt="" className={styles.reportImg} />
                  )}
                </div>
                <RemovalActions requestId={r._id} />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className={styles.stateGroup}>
        <h2 className={styles.stateGroupTitle}>
          Reports {reportRows.length > 0 && <span className={styles.count}>({reportRows.length} open)</span>}
        </h2>
        {reportRows.length === 0 ? (
          <p className={styles.count}>No open reports.</p>
        ) : (
          <div className={styles.reports}>
            {reportRows.map((r) => (
              <article key={r.id} className={styles.report}>
                <div className={styles.reportMain}>
                  <p className={styles.reportMeta}>
                    <strong>{r.type === "avatar" ? "Profile picture" : r.type[0].toUpperCase() + r.type.slice(1)}</strong> by {r.author} in{" "}
                    {r.href ? <a href={r.href} target="_blank" rel="noopener noreferrer">{r.where}</a> : r.where}
                    {" · "}
                    {r.count > 1 ? `${r.count} reports` : `reported by ${r.reporter}`} · {r.date}
                  </p>
                  <p className={styles.reportReasons}>
                    {r.reasons.map((x) => (
                      <span key={x} className="pill">{REASON_LABEL[x] || x}</span>
                    ))}
                    {r.note && <em>&ldquo;{r.note}&rdquo;</em>}
                  </p>
                  {r.text && <blockquote className={styles.reportText}>{r.text}</blockquote>}
                  {r.url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.url} alt="Reported" className={styles.reportImg} />
                  )}
                </div>
                <ReportActions reportId={r.id} />
              </article>
            ))}
          </div>
        )}
      </section>

      {groups.length === 0 ? (
        <div className="empty-state">
          <p>Everything has been reviewed.</p>
        </div>
      ) : (
        groups.map((group) => (
          <section key={group.stateName} className={styles.stateGroup}>
            <h2 className={styles.stateGroupTitle}>{group.stateName}</h2>
            <div className="grid-cards">
              {group.items.map((item) => (
                <article key={item._id} className={styles.card}>
                  <div className={styles.imageWrap}>
                    {item.image && !item.image.includes("google.com") ? (
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className={styles.image}
                      />
                    ) : (
                      <div className={styles.placeholder}>
                        <Icon name={item.type === "subplace" ? "compass" : "pin"} size={34} strokeWidth={1.3} />
                      </div>
                    )}
                  </div>

                  <div className={styles.body}>
                    <h3 className={styles.placeName}>{item.name}</h3>
                    {item.type === "subplace" ? (
                      <span className={styles.slug}>
                        {item.placeType === "spot" ? "Spot" : "Area"} · {item.stateName}
                      </span>
                    ) : (
                      <span className={styles.slug}>
                        Place to Visit · {item.subplaceName} · {item.stateName}
                      </span>
                    )}
                    {item.description && (
                      <p className={styles.desc}>{item.description}</p>
                    )}
                    <ManagePlace
                      endpoint={item.endpoint}
                      initial={item.initial}
                      isAdmin
                      isAttraction={item.type !== "subplace"}
                      parentHref="/admin"
                      tone="light"
                      stay
                      showWho={false}
                      buttonLabel="Edit everything"
                    />
                    <DiscoveryEditor
                      placeId={item.placeId}
                      subplaceId={item.type === "subplace" ? item._id : item.subplaceId}
                      attractionId={item.type === "subplace" ? undefined : item._id}
                      category={item.category}
                      placeCategory={item.placeCategory}
                      location={item.location}
                      placeType={item.placeType}
                    />
                  </div>

                  <div className={styles.actions}>
                    {item.type === "subplace" ? (
                      <>
                        <ApproveButton
                          placeId={item.placeId}
                          subplaceId={item._id}
                        />
                        <RejectButton
                          placeId={item.placeId}
                          subplaceId={item._id}
                        />
                      </>
                    ) : (
                      <>
                        <ApproveAttractionButton
                          placeId={item.placeId}
                          subplaceId={item.subplaceId}
                          attractionId={item._id}
                        />
                        <RejectAttractionButton
                          placeId={item.placeId}
                          subplaceId={item.subplaceId}
                          attractionId={item._id}
                        />
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))
      )}

      {removed.length > 0 && (
        <section className={styles.mapSection}>
          <h2 className={styles.stateGroupTitle}>Removed places</h2>
          <p className={styles.mapIntro}>
            Places that were rejected or deleted. Open one and set its status to Approved to bring it back.
          </p>
          <details className={styles.mapGroup}>
            <summary>
              Removed
              <span>{removed.length} place{removed.length !== 1 ? "s" : ""}</span>
            </summary>
            <ul>
              {removed.map((r) => (
                <li key={r.key}>
                  <div className={styles.mapName}>
                    {r.name} <span>{r.where}</span>
                  </div>
                  <ManagePlace
                    endpoint={r.endpoint}
                    initial={r.initial}
                    isAdmin
                    isAttraction={r.isAttraction}
                    parentHref="/admin"
                    tone="light"
                    stay
                    showWho={false}
                    buttonLabel="Edit or restore"
                  />
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}

      <section className={styles.mapSection}>
        <h2 className={styles.stateGroupTitle}>Map details</h2>
        <p className={styles.mapIntro}>
          Set each approved place&apos;s category and location so it shows on the map.
          {missing > 0 ? ` ${missing} still have no location.` : " Every place has a location."}
        </p>
        {mapItems.map((group) => (
          <details key={group.stateName} className={styles.mapGroup}>
            <summary>
              {group.stateName}
              <span>
                {group.items.length} place{group.items.length !== 1 ? "s" : ""}
                {group.items.some((i) => !i.location) &&
                  ` · ${group.items.filter((i) => !i.location).length} need a location`}
              </span>
            </summary>
            <ul>
              {group.items.map((item) => (
                <li key={item.key}>
                  <div className={styles.mapName}>
                    {item.name} <span>{item.label}</span>
                  </div>
                  <ManagePlace
                    endpoint={item.endpoint}
                    initial={item.initial}
                    isAdmin
                    isAttraction={Boolean(item.attractionId)}
                    parentHref="/admin"
                    tone="light"
                    stay
                    showWho={false}
                    buttonLabel="Edit everything"
                  />
                  <DiscoveryEditor
                    placeId={item.placeId}
                    subplaceId={item.subplaceId}
                    attractionId={item.attractionId}
                    category={item.category}
                    placeCategory={item.placeCategory}
                    location={item.location}
                    placeType={item.placeType}
                  />
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>
    </div>
  );
}
