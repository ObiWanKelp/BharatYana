import { BRAND, titled } from "@/lib/brand";
import Link from "next/link";
import { connectDB } from "@/lib/db";
import { getViewer, publicViewer } from "@/lib/places/visibility";
import { getIndiaOverview } from "@/lib/places/mapData";
import RecommendWizard from "@/components/recommend/RecommendWizard";

export const dynamic = "force-dynamic";
export const metadata = { title: titled("Recommend a place") };

export default async function RecommendPage() {
  await connectDB();
  const viewer = await getViewer();

  if (!viewer.user) {
    return (
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "96px 20px", textAlign: "center" }}>
        <h1 style={{ fontSize: "2rem" }}>Recommend a place</h1>
        <p style={{ color: "var(--text-muted)", margin: "12px 0 24px" }}>
          Sign in to share places you&apos;ve been to. Every approved recommendation counts towards unlocking rare places.
        </p>
        <Link href="/login" className="btn btn-primary">Sign in</Link>
      </div>
    );
  }

  const { states } = await getIndiaOverview(viewer);
  // Only what the wizard needs: map slug -> { slug, name, stats }.
  const slim = Object.fromEntries(
    Object.entries(states).map(([k, v]) => [k, { slug: v.slug, name: v.name, stats: v.stats }]),
  );

  return (
    <div style={{ padding: "40px 1.25rem 80px" }}>
      <div style={{ maxWidth: 820, margin: "0 auto 20px" }}>
        <p style={{ fontSize: 12, letterSpacing: ".14em", textTransform: "uppercase", color: "var(--accent)" }}>Share a place</p>
        <h1 style={{ fontSize: "clamp(1.9rem, 4vw, 2.6rem)", marginTop: 4 }}>Recommend a place you&apos;ve been to</h1>
      </div>
      <RecommendWizard states={slim} viewer={publicViewer(viewer)} />
    </div>
  );
}
