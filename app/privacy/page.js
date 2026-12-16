import Link from "next/link";
import { BRAND, titled } from "@/lib/brand";
import LegalPage, { Contact } from "@/components/legal/LegalPage";

export const metadata = { title: titled("Privacy policy"), description: `What ${BRAND.name} collects and why.` };
export const dynamic = "force-dynamic";

export default function PrivacyPage() {
  return (
    <LegalPage
      current="/privacy"
      title="Privacy policy"
      intro={`What ${BRAND.name} collects, why, who else handles it, and how to get it deleted. We follow India's Digital Personal Data Protection Act, 2023.`}
    >
      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your account:</strong> name, email address and a scrambled (hashed) password. If you sign in with
          Google, we receive your name, email, Google account ID and profile picture instead of a password.
        </li>
        <li>
          <strong>What you post:</strong> places, photos, tips, ratings, comments, and the places you save or mark as
          visited. Your name and picture are shown next to your posts and on your public traveller profile.
        </li>
        <li>
          <strong>Security data:</strong> a login session record with your browser type, and your IP address for a few
          minutes to an hour to stop spam and password guessing.
        </li>
      </ul>
      <p>
        When you use &ldquo;Show places near me&rdquo;, your location is used in your browser to find nearby places and
        is not saved. We don&apos;t sell your data, show ads, or use tracking or analytics cookies.
      </p>

      <h2>Cookies and storage</h2>
      <p>
        We use one cookie to keep you logged in. Your browser also remembers small settings, such as whether you have
        seen the map tour. Nothing is used to follow you across other websites.
      </p>

      <h2>Who else handles it</h2>
      <ul>
        <li>Vercel hosts the website, and MongoDB stores the database.</li>
        <li>Cloudinary stores and resizes photos.</li>
        <li>MapTiler serves the street map, so it sees your IP address when the map loads.</li>
        <li>Our email provider (Gmail, Brevo or Resend) sends confirmation and password emails.</li>
        <li>Google handles &ldquo;Sign in with Google&rdquo; if you use it.</li>
      </ul>
      <p>These services may process data outside India. They only receive what they need to do their job.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Edit or delete your places, photos and comments from their pages.</li>
        <li>Change or remove your profile picture from your account page.</li>
        <li>Log out of every device from your account page.</li>
        <li>
          Delete your account from your account page. This deletes your login, profile, photos, comments, tips,
          ratings, and saved and visited lists straight away. Places you recommended stay in the guide without your
          name, so other travellers&apos; photos and comments on them aren&apos;t lost; delete a place first if you want
          it gone too.
        </li>
      </ul>
      <p>
        You can also ask us what we hold about you, or to correct or erase it, by contacting us.
      </p>

      <h2>Children</h2>
      <p>
        You need to be 18 or older to make an account, or have a parent or guardian&apos;s consent. If you believe a child
        has made an account without it, contact us and we will delete it.
      </p>

      <h2>Contact and grievances</h2>
      <p>
        For privacy questions, requests or complaints, contact <Contact />. We will acknowledge your message and work to resolve
        it as quickly as we can. See also our <Link href="/terms">terms of use</Link>.
      </p>
    </LegalPage>
  );
}
