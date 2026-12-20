import { FileText, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHero, Prose } from '../../components/Content'
import { Alert } from '../../components/ui'
import { useI18n } from '../../i18n'

// Plain-language drafts that describe what the software really does. They have not been reviewed by a lawyer:
// that review is required before a public launch (noted in PROJECT_STATUS.md). The Hindi version shows a note
// and the English text, so nobody relies on an unchecked translation of legal terms.

const UPDATED = '18 December 2026'

function DraftNote() {
  const { pick } = useI18n()
  return (
    <Alert tone="warning" title={pick({ en: 'Draft', hi: 'मसौदा' })}>
      {pick({
        en: 'This text describes how FoodRescue works today. It will be reviewed by a lawyer before public launch and may change.',
        hi: 'यह पाठ बताता है कि FoodRescue आज कैसे काम करता है। सार्वजनिक शुरुआत से पहले इसकी क़ानूनी जाँच होगी और यह बदल सकता है। नीचे का पाठ अभी केवल अंग्रेज़ी में है।',
      })}
    </Alert>
  )
}

export function TermsPage() {
  return (
    <>
      <PageHero icon={FileText} title="Terms of use" lead={`Last updated ${UPDATED}`} />
      <Prose>
        <DraftNote />
        <h2>1. What FoodRescue is</h2>
        <p>FoodRescue is a free platform that connects people and organizations that have surplus food (donors) with NGOs and recipient organizations that can use it, and with volunteers who can carry it. FoodRescue does not buy, sell, cook, store or transport food itself.</p>
        <h2>2. Your account</h2>
        <ul>
          <li>Give accurate information, including your role, organization details and documents.</li>
          <li>Keep your password secret. You are responsible for what is done with your account.</li>
          <li>One person or organization per account. Do not register on behalf of others without their permission.</li>
        </ul>
        <h2>3. Donors</h2>
        <ul>
          <li>List only food that is fit to eat, described honestly, including allergens, preparation time and storage.</li>
          <li>Follow the <Link to="/food-safety" className="font-semibold text-brand-700 underline">food-safety rules</Link>. Never list food that has been served, reheated more than once, or is past its best-before date.</li>
          <li>Food businesses remain responsible for complying with the food-safety law that applies to them.</li>
          <li>Food is given free of charge. You may not ask for payment through FoodRescue.</li>
        </ul>
        <h2>4. NGOs, recipients and volunteers</h2>
        <ul>
          <li>Reserve only what you can collect and use before the deadline. Cancel promptly if your plans change.</li>
          <li>Inspect food at pickup and before serving. Refuse food that seems unsafe and report it.</li>
          <li>Food received through FoodRescue must not be sold.</li>
          <li>Volunteers carry food with care, keep to the agreed times, and use contact details only for the mission.</li>
        </ul>
        <h2>5. Safety checks are screening, not a guarantee</h2>
        <p>Automatic checks and admin reviews reduce risk but cannot guarantee that food is safe. Everyone who handles or serves food must use their own judgement. If someone feels unwell after eating donated food, get medical help first, then report it.</p>
        <h2>6. Conduct</h2>
        <p>Do not harass anyone, misuse contact details, file false reports, or try to get around limits, verification or security. We may limit, suspend or close accounts that break these terms, and we keep a record of such decisions.</p>
        <h2>7. Ratings and reports</h2>
        <p>Ratings must be honest and about the rescue itself. Reports are reviewed by our team; outcomes are shared with the person who filed them.</p>
        <h2>8. Changes</h2>
        <p>We may update these terms. Significant changes will be announced in the app before they take effect.</p>
        <h2>9. Contact</h2>
        <p>Questions about these terms: see the <Link to="/contact" className="font-semibold text-brand-700 underline">contact page</Link>.</p>
      </Prose>
    </>
  )
}

export function PrivacyPage() {
  return (
    <>
      <PageHero icon={Lock} title="Privacy policy" lead={`Last updated ${UPDATED}`} />
      <Prose>
        <DraftNote />
        <h2>What we collect</h2>
        <ul>
          <li><strong>Account:</strong> name, email address, password (stored only as a one-way hash), phone number if you give it, role, city and the location you choose.</li>
          <li><strong>Organizations:</strong> name, address, registration and FSSAI numbers, service area, food preferences, and the verification documents you upload.</li>
          <li><strong>Volunteers:</strong> vehicle, available days and hours, service radius, and verification documents.</li>
          <li><strong>Activity:</strong> listings and their photos, reservations, missions and their status history, ratings, reports and notifications.</li>
          <li><strong>Security records:</strong> an audit log of important actions (such as sign-ins, verification decisions and suspensions), including the IP address they came from.</li>
        </ul>
        <h2>What others can see</h2>
        <ul>
          <li>The public sees listings with an approximate area (about 1 km), the city, and the donor’s organization name, or only the first name of a household donor.</li>
          <li>Exact pickup addresses, phone numbers and directions are shown only to the donor, to the people with a reservation or mission for that food, and to our admins.</li>
          <li>Verified NGOs appear on the public map at an approximate location.</li>
          <li>Verification documents are visible only to you and our admins. Full review texts are visible only to the person reviewed and admins; others see an average rating.</li>
        </ul>
        <h2>Why we use it</h2>
        <p>To run the service: matching food to nearby organizations, arranging pickups, sending notifications and emails, verifying organizations and volunteers, keeping the platform safe, and counting impact. Impact figures are published only as totals.</p>
        <h2>Cookies and storage</h2>
        <ul>
          <li>One session cookie keeps you signed in. It cannot be read by scripts, is sent only to FoodRescue, and expires after 8 hours.</li>
          <li>Your language choice is saved in your browser.</li>
          <li>We use no advertising or tracking cookies and no third-party analytics.</li>
        </ul>
        <h2>Services we rely on</h2>
        <p>Maps are drawn with tiles from OpenStreetMap; your browser requests them directly, so OpenStreetMap’s servers see your IP address and the map area you view. Your location is only read from your device when you press “Use my location”.</p>
        <h2>How long we keep it</h2>
        <p>Account and activity data are kept while your account is open and as long as needed for safety records and impact reporting afterwards. Uploaded documents are kept while they are needed for verification.</p>
        <h2>Your choices</h2>
        <ul>
          <li>You can see and correct your profile and organization details in your dashboard.</li>
          <li>You can ask us for a copy of your data, or to close your account and delete what we do not need to keep, through the <Link to="/contact" className="font-semibold text-brand-700 underline">contact page</Link>.</li>
        </ul>
        <h2>Security</h2>
        <p>Passwords are hashed, sessions are signed, uploaded files are checked by content and stored under random names, and access to personal details is limited by role. No system is perfectly secure; tell us at once if you notice a problem.</p>
      </Prose>
    </>
  )
}
