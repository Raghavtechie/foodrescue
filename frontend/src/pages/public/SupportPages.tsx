import { ChevronDown, CircleHelp, Flag, Mail, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHero, Section } from '../../components/Content'
import { Alert, ButtonLink, Card } from '../../components/ui'
import { useI18n } from '../../i18n'
import { useAuth } from '../../lib/auth'

type QA = { q: string; a: string }

// ---------------------------------------------------------------- FAQ

export function FaqPage() {
  const { pick } = useI18n()
  const c = pick<{ title: string; lead: string; groups: { title: string; items: QA[] }[]; more: string; contact: string }>({
    en: {
      title: 'Frequently asked questions',
      lead: 'Short answers to what people ask most. Cannot find yours? Get in touch.',
      groups: [
        { title: 'General', items: [
          { q: 'Does FoodRescue cost anything?', a: 'No. Listing, reserving and volunteering are free. Food on FoodRescue is always given, never sold.' },
          { q: 'Which cities do you work in?', a: 'Anywhere in India where donors and organizations sign up. Listings and alerts are based on distance, not on a fixed list of cities.' },
          { q: 'Is FoodRescue available in Hindi?', a: 'Yes. Use the EN / हिं switch at the top or bottom of any page.' },
        ] },
        { title: 'Donating', items: [
          { q: 'Can I donate food cooked at home?', a: 'Yes. Home-cooked listings are reviewed by our team before they are published, and must follow the food-safety rules.' },
          { q: 'Do I need an FSSAI licence?', a: 'Food businesses should add their FSSAI licence number; with it and verification, listings go live without manual review. Households do not need one.' },
          { q: 'What if nobody reserves my food?', a: 'When the collection time passes, the listing closes automatically and you are notified. Nothing stays listed after its deadline.' },
          { q: 'Can I cancel after someone reserved?', a: 'Yes, with a reason. The organization and any volunteer are told at once, and uncollected missions are cancelled.' },
        ] },
        { title: 'Receiving', items: [
          { q: 'Who can reserve food?', a: 'NGOs and recipient organizations (shelters, community kitchens and similar) with a confirmed email address.' },
          { q: 'Why can I reserve only a little?', a: 'Until our team verifies your documents you can reserve up to 10 units in at most 2 active reservations. Verification lifts these limits.' },
          { q: 'How long is a reservation held?', a: '45 minutes. Arrange the pickup (yourselves or a volunteer) in that time, or the food is released for others.' },
          { q: 'What does the match score mean?', a: 'A score out of 100 combining distance, time left, quantity, diet and allergen fit, and your capacity. Open a listing to see the breakdown.' },
        ] },
        { title: 'Volunteering', items: [
          { q: 'How do I get missions?', a: 'Register as a volunteer, set your area, days and vehicle, and upload an identity proof. Once verified, organizations nearby can send you missions.' },
          { q: 'Do I have to accept every mission?', a: 'No. Decline any mission and it goes to someone else. You can also pause missions from your profile.' },
        ] },
        { title: 'Safety and privacy', items: [
          { q: 'Who sees my address and phone number?', a: 'The public sees only an approximate area (about 1 km). Exact addresses and phone numbers go only to the people involved in a pickup and to our admins.' },
          { q: 'How do I report a problem?', a: 'Use “Report a problem” on the listing or mission page, or in your dashboard. Our team reviews every report.' },
          { q: 'Is the food guaranteed safe?', a: 'No platform can guarantee that. Listings are screened against food-safety rules and reviewed where needed, but everyone must inspect food before serving it.' },
        ] },
      ],
      more: 'Still have a question?', contact: 'Contact us',
    },
    hi: {
      title: 'अक्सर पूछे जाने वाले प्रश्न',
      lead: 'सबसे ज़्यादा पूछे जाने वाले सवालों के छोटे जवाब। आपका सवाल नहीं मिला? संपर्क करें।',
      groups: [
        { title: 'सामान्य', items: [
          { q: 'क्या FoodRescue का कोई शुल्क है?', a: 'नहीं। लिस्टिंग, आरक्षण और स्वयंसेवा मुफ़्त हैं। यहाँ भोजन हमेशा दिया जाता है, कभी बेचा नहीं जाता।' },
          { q: 'आप किन शहरों में काम करते हैं?', a: 'भारत में जहाँ भी दाता और संस्थाएँ जुड़ें। लिस्टिंग और सूचनाएँ दूरी पर आधारित हैं, शहरों की तय सूची पर नहीं।' },
          { q: 'क्या FoodRescue हिंदी में है?', a: 'हाँ। किसी भी पेज के ऊपर या नीचे EN / हिं बटन इस्तेमाल करें।' },
        ] },
        { title: 'दान करना', items: [
          { q: 'क्या घर का बना भोजन दे सकते हैं?', a: 'हाँ। घर की लिस्टिंग प्रकाशन से पहले हमारी टीम देखती है, और खाद्य सुरक्षा नियम मानने होते हैं।' },
          { q: 'क्या FSSAI लाइसेंस ज़रूरी है?', a: 'खाद्य व्यवसाय अपना FSSAI नंबर जोड़ें; उसके और सत्यापन के साथ लिस्टिंग बिना हाथ से जाँच के लाइव होती है। घरों को इसकी ज़रूरत नहीं।' },
          { q: 'अगर कोई आरक्षित न करे तो?', a: 'उठाने का समय बीतते ही लिस्टिंग अपने-आप बंद हो जाती है और आपको सूचना मिलती है।' },
          { q: 'आरक्षण के बाद रद्द कर सकते हैं?', a: 'हाँ, कारण बताकर। संस्था और स्वयंसेवक को तुरंत बताया जाता है।' },
        ] },
        { title: 'भोजन पाना', items: [
          { q: 'कौन आरक्षित कर सकता है?', a: 'पुष्टि किए ईमेल वाले एनजीओ और प्राप्तकर्ता संस्थाएँ (आश्रय गृह, सामुदायिक रसोई आदि)।' },
          { q: 'मैं थोड़ा ही क्यों आरक्षित कर पा रहा हूँ?', a: 'दस्तावेज़ सत्यापन तक आप अधिकतम 2 सक्रिय आरक्षणों में 10 इकाई तक ले सकते हैं। सत्यापन के बाद सीमा हट जाती है।' },
          { q: 'आरक्षण कितनी देर रुकता है?', a: '45 मिनट। इसी समय में पिकअप तय करें, नहीं तो भोजन दूसरों के लिए खुल जाता है।' },
          { q: 'मिलान अंक का क्या मतलब है?', a: '100 में से अंक: दूरी, बचा समय, मात्रा, आहार और एलर्जी, और आपकी क्षमता मिलाकर। लिस्टिंग खोलकर पूरा हिसाब देखें।' },
        ] },
        { title: 'स्वयंसेवा', items: [
          { q: 'मिशन कैसे मिलते हैं?', a: 'स्वयंसेवक के रूप में पंजीकरण करें, इलाक़ा, दिन और वाहन बताएँ, और पहचान प्रमाण अपलोड करें। सत्यापन के बाद पास की संस्थाएँ मिशन भेज सकती हैं।' },
          { q: 'क्या हर मिशन स्वीकार करना ज़रूरी है?', a: 'नहीं। मना करें तो मिशन किसी और को चला जाता है। प्रोफ़ाइल से मिशन रोक भी सकते हैं।' },
        ] },
        { title: 'सुरक्षा और गोपनीयता', items: [
          { q: 'मेरा पता और फ़ोन कौन देखता है?', a: 'सबको केवल अनुमानित इलाक़ा (लगभग 1 किमी)। सटीक पता और फ़ोन केवल पिकअप से जुड़े लोगों और हमारे एडमिन को।' },
          { q: 'समस्या कैसे बताएँ?', a: 'लिस्टिंग या मिशन पेज पर, या डैशबोर्ड में “समस्या बताएँ” इस्तेमाल करें। हमारी टीम हर रिपोर्ट देखती है।' },
          { q: 'क्या भोजन सुरक्षित होने की गारंटी है?', a: 'कोई भी प्लेटफ़ॉर्म यह गारंटी नहीं दे सकता। लिस्टिंग की जाँच होती है, पर परोसने से पहले हर किसी को भोजन देखना चाहिए।' },
        ] },
      ],
      more: 'अब भी कोई सवाल?', contact: 'संपर्क करें',
    },
  })
  return (
    <>
      <PageHero icon={CircleHelp} tone="sky" title={c.title} lead={c.lead} />
      <Section>
        <div className="space-y-10">
          {c.groups.map((g) => (
            <div key={g.title}>
              <h2 className="mb-3 text-xl font-bold">{g.title}</h2>
              <div className="divide-y divide-line rounded-card bg-white ring-1 ring-line">
                {g.items.map((it) => (
                  <details key={it.q} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                      {it.q}
                      <ChevronDown className="size-5 shrink-0 text-muted transition group-open:rotate-180" aria-hidden />
                    </summary>
                    <p className="mt-2 text-pretty text-muted">{it.a}</p>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap items-center gap-4">
          <p className="font-semibold">{c.more}</p>
          <ButtonLink to="/contact" variant="secondary">{c.contact}</ButtonLink>
        </div>
      </Section>
    </>
  )
}

// ---------------------------------------------------------------- contact

/** Set VITE_CONTACT_EMAIL in frontend/.env for the address to show. No address is made up here. */
const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || null

export function ContactPage() {
  const { pick } = useI18n()
  const { user } = useAuth()
  const c = pick({
    en: {
      title: 'Contact us', lead: 'We read every message. For a problem with a listing, a pickup or a person, a report reaches our team fastest.',
      reportTitle: 'Report a problem', reportBody: 'Food safety, no-shows, food not as described, behaviour or fraud. Reports are linked to the listing or person, so we can act on them.',
      reportAction: 'File a report', signIn: 'Sign in to report',
      emailTitle: 'Email', emailBody: 'Partnerships, press, or anything else.', noEmail: 'Our contact address will be published here soon. Until then, signed-in users can file a report.',
      faqTitle: 'Quick answers', faqBody: 'Many questions are answered in our FAQ.', faqAction: 'Read the FAQ',
      emergency: 'In a medical emergency, call 112 or go to the nearest hospital first.',
    },
    hi: {
      title: 'संपर्क करें', lead: 'हम हर संदेश पढ़ते हैं। किसी लिस्टिंग, पिकअप या व्यक्ति से जुड़ी समस्या हो तो रिपोर्ट सबसे जल्दी हमारी टीम तक पहुँचती है।',
      reportTitle: 'समस्या बताएँ', reportBody: 'खाद्य सुरक्षा, न आना, भोजन बताए जैसा न होना, व्यवहार या धोखा। रिपोर्ट लिस्टिंग या व्यक्ति से जुड़ी होती है, ताकि हम कार्रवाई कर सकें।',
      reportAction: 'रिपोर्ट करें', signIn: 'रिपोर्ट के लिए साइन इन करें',
      emailTitle: 'ईमेल', emailBody: 'साझेदारी, मीडिया, या कुछ और।', noEmail: 'हमारा संपर्क पता जल्द यहाँ प्रकाशित होगा। तब तक साइन इन किए उपयोगकर्ता रिपोर्ट कर सकते हैं।',
      faqTitle: 'झटपट जवाब', faqBody: 'कई सवालों के जवाब FAQ में हैं।', faqAction: 'FAQ पढ़ें',
      emergency: 'चिकित्सा आपात स्थिति में पहले 112 पर कॉल करें या नज़दीकी अस्पताल जाएँ।',
    },
  })
  return (
    <>
      <PageHero icon={MessageCircle} title={c.title} lead={c.lead} />
      <Section>
        <div className="grid gap-5 md:grid-cols-3">
          <Card className="flex flex-col p-6">
            <Flag className="size-6 text-brand-600" />
            <h2 className="mt-4 font-semibold">{c.reportTitle}</h2>
            <p className="mt-1.5 flex-1 text-sm text-muted">{c.reportBody}</p>
            <ButtonLink className="mt-5 self-start" to={user ? '/dashboard/complaints?new=1' : '/login?next=%2Fdashboard%2Fcomplaints%3Fnew%3D1'}>
              {user ? c.reportAction : c.signIn}
            </ButtonLink>
          </Card>
          <Card className="flex flex-col p-6">
            <Mail className="size-6 text-brand-600" />
            <h2 className="mt-4 font-semibold">{c.emailTitle}</h2>
            <p className="mt-1.5 flex-1 text-sm text-muted">{CONTACT_EMAIL ? c.emailBody : c.noEmail}</p>
            {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="mt-5 font-semibold text-brand-700 hover:underline">{CONTACT_EMAIL}</a>}
          </Card>
          <Card className="flex flex-col p-6">
            <CircleHelp className="size-6 text-brand-600" />
            <h2 className="mt-4 font-semibold">{c.faqTitle}</h2>
            <p className="mt-1.5 flex-1 text-sm text-muted">{c.faqBody}</p>
            <Link to="/faq" className="mt-5 font-semibold text-brand-700 hover:underline">{c.faqAction} →</Link>
          </Card>
        </div>
        <Alert tone="warning" className="mt-8">{c.emergency}</Alert>
      </Section>
    </>
  )
}
