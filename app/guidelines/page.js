import { BRAND, titled } from "@/lib/brand";
import LegalPage, { Contact } from "@/components/legal/LegalPage";

export const metadata = { title: titled("Community guidelines"), description: `How to post on ${BRAND.name}.` };
export const dynamic = "force-dynamic";

export default function GuidelinesPage() {
  return (
    <LegalPage
      current="/guidelines"
      title="Community guidelines"
      intro="The guide is only as good as what travellers share. A few rules keep it useful and kind."
    >
      <h2>Share real places you know</h2>
      <ul>
        <li>Recommend places you have been to, with details that help the next person: when to go, how to get there, what to skip.</li>
        <li>Put the pin where the place really is, and pick the category that fits best.</li>
        <li>Use your own photos. No watermarks, screenshots or images from other sites.</li>
      </ul>

      <h2>Protect fragile places</h2>
      <ul>
        <li>Mark sacred, protected or easily damaged places as rare so their exact location stays with contributors.</li>
        <li>Don&apos;t encourage trespassing, entering restricted areas, disturbing wildlife or leaving litter.</li>
        <li>Respect local customs, dress codes and photography rules, and say so in your tips.</li>
      </ul>

      <h2>Not allowed</h2>
      <ul>
        <li>Hate, harassment, threats or abuse towards any person, community, religion, caste or region.</li>
        <li>Photos that show people in private moments, or children, without permission.</li>
        <li>Adverts, paid reviews, referral links, or posts about your own business without saying so.</li>
        <li>Personal details such as phone numbers or addresses of private people.</li>
        <li>Anything illegal under Indian law, sexual content, or graphic violence.</li>
      </ul>

      <h2>When something breaks the rules</h2>
      <p>
        Use the Report button on the post. Admins review reports and may edit or remove posts and, for repeated or
        serious breaks, close accounts. If you think we got it wrong, contact <Contact />.
      </p>
    </LegalPage>
  );
}
