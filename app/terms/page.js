import Link from "next/link";
import { BRAND, titled } from "@/lib/brand";
import LegalPage, { Contact } from "@/components/legal/LegalPage";

export const metadata = { title: titled("Terms of use"), description: `The rules for using ${BRAND.name}.` };
export const dynamic = "force-dynamic";

export default function TermsPage() {
  return (
    <LegalPage
      current="/terms"
      title="Terms of use"
      intro={`${BRAND.name} is a free, community-written guide to places in India. These terms are the agreement between you and us when you use it.`}
    >
      <h2>Using {BRAND.name}</h2>
      <p>
        Anyone can browse. To recommend places, add photos, rate, comment or save places you need an account, and you
        need to confirm your email address before you can log in. You need to be 18 or older to make an account, or
        have a parent or guardian&apos;s consent.
      </p>
      <p>Keep your password to yourself. You are responsible for what happens under your account.</p>

      <h2>What you post</h2>
      <p>
        You keep the rights to the places, photos, tips and comments you post. By posting, you give {BRAND.name} a
        free, worldwide, non-exclusive licence to show, store, resize and share that content on the site and in links
        to it, for as long as it is on the site.
      </p>
      <p>
        Only post things you have the right to share: your own photos, your own words, and nothing copied from
        guidebooks or other websites. Posts must follow the <Link href="/guidelines">community guidelines</Link>.
      </p>
      <p>
        New places and some photos are reviewed before they go live. We may edit a post&apos;s category, location or
        details to keep the guide accurate, and we may remove posts or close accounts that break these terms.
      </p>

      <h2>Rare places</h2>
      <p>
        Some places are marked rare because they are fragile, sacred or little known. Their exact location is only shown
        to people who have contributed to the guide. Please don&apos;t share those locations elsewhere, and treat the
        places with care.
      </p>

      <h2>Editing and deleting</h2>
      <p>
        You can edit or delete what you post. If other travellers have added photos or comments to a place you
        recommended, deleting it sends a request to the admins so their contributions aren&apos;t lost without a look.
        You can delete your account at any time from your account page; see the{" "}
        <Link href="/privacy">privacy policy</Link> for what is removed.
      </p>

      <h2>Travel at your own risk</h2>
      <p>
        Everything on {BRAND.name} is written by travellers and may be out of date or wrong. Check opening times,
        permits, safety advice, weather and local rules yourself before you go. We are not responsible for trips,
        bookings or decisions made using the site.
      </p>

      <h2>Our part</h2>
      <p>
        The site is provided as it is, without guarantees that it will always be available or error-free. To the extent
        the law allows, {BRAND.name} is not liable for indirect losses from using it. Nothing in these terms limits
        rights you have under Indian consumer law.
      </p>

      <h2>Changes and contact</h2>
      <p>
        We may update these terms; the date at the top shows the latest version. These terms are governed by the laws of
        India. Questions or complaints: <Contact />.
      </p>
    </LegalPage>
  );
}
