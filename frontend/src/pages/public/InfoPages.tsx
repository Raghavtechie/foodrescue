import {
  Bell, Bike, Building2, CalendarClock, ClipboardCheck, FileCheck2, HandHeart, Heart, Scale, ShieldCheck,
  Sparkles, Star, Timer, Truck, Users, Utensils,
} from 'lucide-react'
import { CtaBand, FeatureGrid, PageHero, Section, Steps, Checklist } from '../../components/Content'
import { ButtonLink } from '../../components/ui'
import { useI18n } from '../../i18n'

// ---------------------------------------------------------------- how it works

export function HowItWorksPage() {
  const { pick } = useI18n()
  const c = pick({
    en: {
      title: 'How FoodRescue works',
      lead: 'Surplus food has a few hours to reach someone. FoodRescue is built around that clock: quick listing, automatic matching, and a pickup everyone can follow.',
      stepsTitle: 'From listing to plate',
      steps: [
        { title: 'A donor lists surplus food', body: 'What it is, how much, how it is stored, and the latest time it can be collected. Photos are optional. The listing takes about a minute.' },
        { title: 'Safety checks run straight away', body: 'Holding time for cooked food, best-before dates, cold chain and allergens are checked automatically. Home kitchens, unverified businesses and very large listings go to our team first.' },
        { title: 'Nearby NGOs and recipients are alerted', body: 'Each listing gets a match score for every organization nearby, based on distance, time left, quantity, diet and allergen needs, and capacity. You can see why a score is what it is.' },
        { title: 'They reserve what they can use', body: 'Reservations are atomic, so two people can never take the same food. A reservation is held for 45 minutes while the pickup is arranged.' },
        { title: 'Pickup by the organization or a volunteer', body: 'The organization collects it itself or asks a verified volunteer nearby. The exact address is only shared with the people doing the pickup.' },
        { title: 'Delivered, confirmed, counted', body: 'Each step is tracked live. When the organization confirms receipt, the meals and kilograms are added to everyone’s impact, and both sides can rate each other.' },
      ],
      rulesTitle: 'Rules that keep it fair and safe',
      rules: [
        { title: 'Urgency is visible', body: 'Critical listings must be collected within 2 hours, urgent ones within 6. They are marked on every list and on the map.' },
        { title: 'Expired means gone', body: 'Once the collection time passes, a listing disappears from search and any uncollected reservation is released automatically.' },
        { title: 'Verified before full access', body: 'New organizations can reserve up to 10 units across at most 2 active reservations until our team verifies their documents.' },
        { title: 'Privacy by default', body: 'The public sees an approximate area (about 1 km). Phone numbers and exact addresses go only to the people involved in a pickup.' },
        { title: 'Two-way ratings', body: 'After a delivery, the donor, the organization and the volunteer can rate each other once, within 14 days.' },
        { title: 'Reports reach a human', body: 'Anyone involved in a rescue can report a problem. Our team reviews every report and can suspend accounts.' },
      ],
      cta: 'Ready to try it?', ctaBody: 'Join as a donor, an organization or a volunteer.', ctaAction: 'Create an account',
    },
    hi: {
      title: 'FoodRescue कैसे काम करता है',
      lead: 'बचे भोजन के पास किसी तक पहुँचने के लिए कुछ ही घंटे होते हैं। FoodRescue इसी घड़ी के हिसाब से बना है: झटपट लिस्टिंग, अपने-आप मिलान, और ऐसा पिकअप जिसे हर कोई देख सके।',
      stepsTitle: 'लिस्टिंग से थाली तक',
      steps: [
        { title: 'दाता बचा भोजन लिस्ट करता है', body: 'क्या है, कितना है, कैसे रखा है, और ज़्यादा से ज़्यादा कब तक उठाया जा सकता है। फ़ोटो ज़रूरी नहीं। लगभग एक मिनट लगता है।' },
        { title: 'सुरक्षा जाँच तुरंत', body: 'पके भोजन का रखने का समय, बेस्ट-बिफ़ोर तारीख़, ठंडा भंडारण और एलर्जी कारक अपने-आप जाँचे जाते हैं। घर का भोजन, असत्यापित व्यवसाय और बहुत बड़ी लिस्टिंग पहले हमारी टीम देखती है।' },
        { title: 'पास के एनजीओ और प्राप्तकर्ताओं को सूचना', body: 'हर लिस्टिंग का हर पास की संस्था के लिए मिलान अंक बनता है: दूरी, बचा समय, मात्रा, आहार और एलर्जी, और क्षमता के आधार पर। आप देख सकते हैं कि अंक क्यों मिला।' },
        { title: 'ज़रूरत भर आरक्षण', body: 'आरक्षण एक साथ दो लोगों को एक ही भोजन नहीं देता। पिकअप तय करने के लिए आरक्षण 45 मिनट तक रोका जाता है।' },
        { title: 'संस्था या स्वयंसेवक द्वारा पिकअप', body: 'संस्था ख़ुद उठाती है या पास के सत्यापित स्वयंसेवक से कहती है। सटीक पता केवल पिकअप करने वालों को दिखता है।' },
        { title: 'पहुँचा, पुष्टि हुई, गिना गया', body: 'हर कदम लाइव दिखता है। संस्था के पुष्टि करते ही भोजन और किलो सबके प्रभाव में जुड़ जाते हैं, और सब एक-दूसरे को रेटिंग दे सकते हैं।' },
      ],
      rulesTitle: 'नियम जो इसे न्यायपूर्ण और सुरक्षित रखते हैं',
      rules: [
        { title: 'जल्दी साफ़ दिखती है', body: 'अति आवश्यक लिस्टिंग 2 घंटे में, ज़रूरी लिस्टिंग 6 घंटे में उठानी होती है। हर सूची और नक्शे पर इन्हें चिह्नित किया जाता है।' },
        { title: 'समय गया तो लिस्टिंग गई', body: 'उठाने का समय बीतते ही लिस्टिंग खोज से हट जाती है और बिना उठाया आरक्षण अपने-आप छूट जाता है।' },
        { title: 'पूरी पहुँच से पहले सत्यापन', body: 'नई संस्थाएँ सत्यापन होने तक अधिकतम 2 सक्रिय आरक्षणों में कुल 10 इकाई तक आरक्षित कर सकती हैं।' },
        { title: 'गोपनीयता पहले', body: 'सबको केवल अनुमानित इलाक़ा (लगभग 1 किमी) दिखता है। फ़ोन नंबर और सटीक पता केवल पिकअप से जुड़े लोगों को मिलते हैं।' },
        { title: 'दोनों तरफ़ से रेटिंग', body: 'डिलीवरी के बाद दाता, संस्था और स्वयंसेवक 14 दिनों के भीतर एक बार एक-दूसरे को रेटिंग दे सकते हैं।' },
        { title: 'शिकायत इंसान तक पहुँचती है', body: 'बचाव से जुड़ा कोई भी व्यक्ति समस्या बता सकता है। हमारी टीम हर रिपोर्ट देखती है और खाते निलंबित कर सकती है।' },
      ],
      cta: 'आज़माने को तैयार?', ctaBody: 'दाता, संस्था या स्वयंसेवक के रूप में जुड़ें।', ctaAction: 'खाता बनाएँ',
    },
  })
  return (
    <>
      <PageHero icon={Timer} title={c.title} lead={c.lead} />
      <Section title={c.stepsTitle}><Steps items={c.steps} /></Section>
      <Section muted title={c.rulesTitle}>
        <FeatureGrid items={c.rules} icons={[Timer, CalendarClock, FileCheck2, ShieldCheck, Star, ClipboardCheck]} />
      </Section>
      <CtaBand title={c.cta} body={c.ctaBody} to="/register" action={c.ctaAction} />
    </>
  )
}

// ---------------------------------------------------------------- donors

export function DonorsPage() {
  const { pick, t } = useI18n()
  const c = pick({
    en: {
      eyebrow: 'For donors', title: 'Your surplus is someone’s next meal',
      lead: 'Restaurants, caterers, hotels, canteens, shops, event hosts and households: list extra food in a minute and see exactly where it went.',
      business: 'Register a business', household: 'Donate from home',
      whyTitle: 'Why donors use FoodRescue',
      why: [
        { title: 'Fast to list', body: 'One short form. Saved addresses, sensible defaults and photos from your phone.' },
        { title: 'Matched to the right people', body: 'Only nearby organizations that can use your food, with your diet and allergen details, are alerted.' },
        { title: 'You stay in control', body: 'Edit or cancel any time before pickup. See who reserved what and when they are coming.' },
        { title: 'Proof of impact', body: 'Meals and kilograms rescued are counted from confirmed deliveries. Download your record as CSV.' },
      ],
      canTitle: 'What you can share',
      can: ['Freshly cooked food that has been kept hot, cold or frozen correctly', 'Sealed packaged food within its best-before date', 'Fruit, vegetables and bakery items that are still good to eat', 'Dairy kept refrigerated (or sealed, shelf-stable products such as UHT milk)'],
      cannotTitle: 'Please do not list',
      cannot: ['Leftovers from plates or food that has been served to someone', 'Food that has been reheated more than once', 'Packaged food past its best-before date', 'Cooked food kept at room temperature for more than 4 hours'],
      pathTitle: 'Businesses and households',
      path: [
        { title: 'Verified food businesses', body: 'Upload your registration and FSSAI licence once. After verification, your listings go live as soon as they pass the automatic checks.' },
        { title: 'Households and new businesses', body: 'Welcome too. Each listing is reviewed by our team before it is published, usually within minutes during the day.' },
      ],
      safety: 'Read the full food-safety rules', cta: 'Have extra food today?', ctaAction: t('nav.donateFood'),
    },
    hi: {
      eyebrow: 'दाताओं के लिए', title: 'आपका बचा भोजन, किसी का अगला खाना',
      lead: 'रेस्तराँ, कैटरर, होटल, कैंटीन, दुकानें, आयोजक और घर: एक मिनट में बचा भोजन लिस्ट करें और देखें कि वह कहाँ पहुँचा।',
      business: 'व्यवसाय पंजीकृत करें', household: 'घर से दान करें',
      whyTitle: 'दाता FoodRescue क्यों चुनते हैं',
      why: [
        { title: 'झटपट लिस्टिंग', body: 'एक छोटा फ़ॉर्म। सहेजे पते, समझदार डिफ़ॉल्ट और फ़ोन से फ़ोटो।' },
        { title: 'सही लोगों से मिलान', body: 'केवल पास की वही संस्थाएँ सूचित होती हैं जो आपका भोजन इस्तेमाल कर सकती हैं।' },
        { title: 'नियंत्रण आपके हाथ', body: 'पिकअप से पहले कभी भी बदलें या रद्द करें। देखें किसने क्या आरक्षित किया और कब आ रहे हैं।' },
        { title: 'प्रभाव का प्रमाण', body: 'पुष्टि हुई डिलीवरी से भोजन और किलो गिने जाते हैं। अपना रिकॉर्ड CSV में डाउनलोड करें।' },
      ],
      canTitle: 'आप क्या दे सकते हैं',
      can: ['ताज़ा पका भोजन जो सही तरह गरम, ठंडा या जमा कर रखा गया हो', 'बेस्ट-बिफ़ोर तारीख़ के भीतर सील बंद पैकेट वाला भोजन', 'खाने योग्य फल, सब्ज़ियाँ और बेकरी का सामान', 'फ़्रिज में रखा दूध-उत्पाद (या सील बंद UHT जैसे उत्पाद)'],
      cannotTitle: 'कृपया लिस्ट न करें',
      cannot: ['थाली का बचा या परोसा जा चुका भोजन', 'एक से ज़्यादा बार गरम किया भोजन', 'बेस्ट-बिफ़ोर तारीख़ निकल चुका पैकेट वाला भोजन', 'कमरे के तापमान पर 4 घंटे से ज़्यादा रखा पका भोजन'],
      pathTitle: 'व्यवसाय और घर',
      path: [
        { title: 'सत्यापित खाद्य व्यवसाय', body: 'एक बार पंजीकरण और FSSAI लाइसेंस अपलोड करें। सत्यापन के बाद आपकी लिस्टिंग स्वचालित जाँच पास होते ही लाइव हो जाती है।' },
        { title: 'घर और नए व्यवसाय', body: 'आपका भी स्वागत है। हर लिस्टिंग प्रकाशन से पहले हमारी टीम देखती है, दिन में आम तौर पर कुछ ही मिनटों में।' },
      ],
      safety: 'खाद्य सुरक्षा के पूरे नियम पढ़ें', cta: 'आज भोजन बचा है?', ctaAction: t('nav.donateFood'),
    },
  })
  return (
    <>
      <PageHero icon={HandHeart} tone="blush" eyebrow={c.eyebrow} title={c.title} lead={c.lead}>
        <ButtonLink to="/register?role=BUSINESS_DONOR" size="lg">{c.business}</ButtonLink>
        <ButtonLink to="/register?role=INDIVIDUAL_DONOR" size="lg" variant="secondary">{c.household}</ButtonLink>
      </PageHero>
      <Section title={c.whyTitle}><FeatureGrid cols={2} items={c.why} icons={[Timer, Sparkles, ClipboardCheck, Scale]} /></Section>
      <Section muted>
        <div className="grid gap-10 md:grid-cols-2">
          <div><h2 className="mb-5 text-xl font-bold">{c.canTitle}</h2><Checklist items={c.can} /></div>
          <div><h2 className="mb-5 text-xl font-bold">{c.cannotTitle}</h2><Checklist tone="bad" items={c.cannot} /></div>
        </div>
        <ButtonLink to="/food-safety" variant="secondary" className="mt-8">{c.safety}</ButtonLink>
      </Section>
      <Section title={c.pathTitle}><FeatureGrid cols={2} items={c.path} icons={[Building2, Utensils]} /></Section>
      <CtaBand title={c.cta} to="/dashboard/donations/new" action={c.ctaAction} />
    </>
  )
}

// ---------------------------------------------------------------- NGOs and recipients

export function NgosPage() {
  const { pick } = useI18n()
  const c = pick({
    en: {
      eyebrow: 'For NGOs and recipients', title: 'Reliable food for the people you serve',
      lead: 'Shelters, community kitchens, orphanages, old-age homes and NGOs: see good food nearby as soon as it is listed, reserve what you need, and collect it yourself or with a volunteer.',
      ngo: 'Register an NGO', recipient: 'Register as a recipient', browse: 'Browse food now',
      featuresTitle: 'Built for busy teams',
      features: [
        { title: 'Instant alerts', body: 'Get notified the moment matching food is listed within your service radius.' },
        { title: 'Explainable matching', body: 'Each listing shows a 100-point score with the reasons: distance, time left, quantity, diet and allergens, capacity.' },
        { title: 'Set your needs once', body: 'Veg-only, accepted categories, allergens to avoid and daily capacity are used in every match.' },
        { title: 'Volunteer network', body: 'No vehicle free? Ask a verified volunteer nearby, ranked by distance, availability and reliability.' },
        { title: 'Plan ahead', body: 'After four weeks of history, see the food you can expect on each day of the coming week.' },
        { title: 'Reports for funders', body: 'Meals and kilograms received, by category and week, ready to download.' },
      ],
      verifyTitle: 'Getting verified',
      verify: [
        { title: 'Register and add your details', body: 'Name, address, service radius and what food you can accept.' },
        { title: 'Upload documents', body: 'Registration certificate (trust, society or Section 8), and 80G or other proof if you have it. Files are stored privately.' },
        { title: 'Our team reviews them', body: 'Until then you can reserve up to 10 units in at most 2 active reservations. After verification, the limits are lifted.' },
      ],
      cta: 'Start receiving food', ctaAction: 'Register your organization',
    },
    hi: {
      eyebrow: 'एनजीओ और प्राप्तकर्ताओं के लिए', title: 'जिनकी आप सेवा करते हैं, उनके लिए भरोसेमंद भोजन',
      lead: 'आश्रय गृह, सामुदायिक रसोई, अनाथालय, वृद्धाश्रम और एनजीओ: लिस्ट होते ही पास का अच्छा भोजन देखें, ज़रूरत भर आरक्षित करें, और ख़ुद या स्वयंसेवक से उठवाएँ।',
      ngo: 'एनजीओ पंजीकृत करें', recipient: 'प्राप्तकर्ता के रूप में पंजीकरण', browse: 'अभी भोजन देखें',
      featuresTitle: 'व्यस्त टीमों के लिए बना',
      features: [
        { title: 'तुरंत सूचना', body: 'आपके सेवा दायरे में मेल खाता भोजन लिस्ट होते ही सूचना पाएँ।' },
        { title: 'समझ में आने वाला मिलान', body: 'हर लिस्टिंग पर 100 में से अंक और कारण: दूरी, बचा समय, मात्रा, आहार और एलर्जी, क्षमता।' },
        { title: 'ज़रूरतें एक बार बताएँ', body: 'केवल शाकाहारी, स्वीकार्य श्रेणियाँ, बचने वाले एलर्जी कारक और रोज़ की क्षमता हर मिलान में इस्तेमाल होते हैं।' },
        { title: 'स्वयंसेवक नेटवर्क', body: 'गाड़ी नहीं? पास के सत्यापित स्वयंसेवक से कहें, दूरी, उपलब्धता और भरोसे के क्रम में।' },
        { title: 'पहले से योजना', body: 'चार हफ़्ते के इतिहास के बाद, अगले हफ़्ते हर दिन कितना भोजन मिल सकता है, देखें।' },
        { title: 'दानदाताओं के लिए रिपोर्ट', body: 'श्रेणी और हफ़्ते के अनुसार मिला भोजन और किलो, डाउनलोड के लिए तैयार।' },
      ],
      verifyTitle: 'सत्यापन कैसे होता है',
      verify: [
        { title: 'पंजीकरण करें और जानकारी भरें', body: 'नाम, पता, सेवा दायरा और कौन-सा भोजन ले सकते हैं।' },
        { title: 'दस्तावेज़ अपलोड करें', body: 'पंजीकरण प्रमाणपत्र (ट्रस्ट, सोसाइटी या सेक्शन 8), और 80G या अन्य प्रमाण यदि हो। फ़ाइलें निजी रखी जाती हैं।' },
        { title: 'हमारी टीम जाँचती है', body: 'तब तक आप अधिकतम 2 सक्रिय आरक्षणों में 10 इकाई तक ले सकते हैं। सत्यापन के बाद सीमा हट जाती है।' },
      ],
      cta: 'भोजन पाना शुरू करें', ctaAction: 'अपनी संस्था पंजीकृत करें',
    },
  })
  return (
    <>
      <PageHero icon={Building2} tone="leaf" eyebrow={c.eyebrow} title={c.title} lead={c.lead}>
        <ButtonLink to="/register?role=NGO" size="lg">{c.ngo}</ButtonLink>
        <ButtonLink to="/register?role=RECIPIENT" size="lg" variant="secondary">{c.recipient}</ButtonLink>
        <ButtonLink to="/donations" size="lg" variant="ghost">{c.browse}</ButtonLink>
      </PageHero>
      <Section title={c.featuresTitle}><FeatureGrid items={c.features} icons={[Bell, Sparkles, ClipboardCheck, Bike, CalendarClock, Scale]} /></Section>
      <Section muted title={c.verifyTitle}><Steps items={c.verify} /></Section>
      <CtaBand title={c.cta} to="/register?role=NGO" action={c.ctaAction} />
    </>
  )
}

// ---------------------------------------------------------------- volunteers

export function VolunteerPage() {
  const { pick } = useI18n()
  const c = pick({
    en: {
      eyebrow: 'Volunteer', title: 'An hour of your time can feed a family',
      lead: 'Pick up surplus food near you and bring it to an NGO or shelter. Choose the days, hours and distance that suit you, on foot, by bicycle, two-wheeler or car.',
      join: 'Become a volunteer',
      howTitle: 'What a mission looks like',
      how: [
        { title: 'You get a mission request', body: 'An organization picks you from volunteers nearby. You see the food, the pickup area, the drop point and the deadline before you accept.' },
        { title: 'Accept or decline', body: 'No pressure: decline if it does not suit you and it goes to someone else.' },
        { title: 'Pick up and deliver', body: 'Exact addresses and contacts unlock once you accept. Tap through each step (on the way, collected, delivered) so everyone knows where the food is.' },
        { title: 'Get rated, build trust', body: 'After delivery the organization confirms receipt and you can rate each other. Reliable volunteers are suggested first.' },
      ],
      needTitle: 'What you need',
      need: ['A phone and a FoodRescue account', 'An identity proof to upload for verification', 'Clean bags or containers to carry food', 'A little time on the days you choose'],
      safeTitle: 'Your safety',
      safe: ['Your exact location is never shown publicly; organizations see only an approximate area', 'You can pause missions any time from your profile', 'If something feels wrong, do not continue: report it from the mission page'],
      cta: 'Ready to ride?', ctaAction: 'Sign up as a volunteer',
    },
    hi: {
      eyebrow: 'स्वयंसेवक', title: 'आपका एक घंटा किसी परिवार का पेट भर सकता है',
      lead: 'पास से बचा भोजन उठाएँ और किसी एनजीओ या आश्रय गृह तक पहुँचाएँ। अपने अनुकूल दिन, समय और दूरी चुनें: पैदल, साइकिल, दोपहिया या कार से।',
      join: 'स्वयंसेवक बनें',
      howTitle: 'एक मिशन कैसा होता है',
      how: [
        { title: 'मिशन का अनुरोध आता है', body: 'कोई संस्था पास के स्वयंसेवकों में से आपको चुनती है। स्वीकार करने से पहले आप भोजन, पिकअप इलाक़ा, पहुँचाने की जगह और समय-सीमा देखते हैं।' },
        { title: 'स्वीकार या मना करें', body: 'कोई दबाव नहीं: अनुकूल न हो तो मना करें, मिशन किसी और को चला जाएगा।' },
        { title: 'उठाएँ और पहुँचाएँ', body: 'स्वीकार करते ही सटीक पता और संपर्क खुल जाते हैं। हर कदम (रास्ते में, उठाया, पहुँचाया) दर्ज करें ताकि सबको पता रहे।' },
        { title: 'रेटिंग पाएँ, भरोसा बनाएँ', body: 'डिलीवरी के बाद संस्था पुष्टि करती है और आप एक-दूसरे को रेटिंग दे सकते हैं। भरोसेमंद स्वयंसेवक पहले सुझाए जाते हैं।' },
      ],
      needTitle: 'आपको क्या चाहिए',
      need: ['एक फ़ोन और FoodRescue खाता', 'सत्यापन के लिए पहचान प्रमाण', 'भोजन ले जाने के लिए साफ़ थैले या डिब्बे', 'अपने चुने दिनों में थोड़ा समय'],
      safeTitle: 'आपकी सुरक्षा',
      safe: ['आपका सटीक स्थान कभी सार्वजनिक नहीं होता; संस्थाओं को केवल अनुमानित इलाक़ा दिखता है', 'प्रोफ़ाइल से कभी भी मिशन रोक सकते हैं', 'कुछ ग़लत लगे तो आगे न बढ़ें: मिशन पेज से रिपोर्ट करें'],
      cta: 'चलने को तैयार?', ctaAction: 'स्वयंसेवक के रूप में जुड़ें',
    },
  })
  return (
    <>
      <PageHero icon={Bike} tone="sky" eyebrow={c.eyebrow} title={c.title} lead={c.lead}>
        <ButtonLink to="/register?role=VOLUNTEER" size="lg">{c.join}</ButtonLink>
      </PageHero>
      <Section title={c.howTitle}><Steps items={c.how} /></Section>
      <Section muted>
        <div className="grid gap-10 md:grid-cols-2">
          <div><h2 className="mb-5 text-xl font-bold">{c.needTitle}</h2><Checklist items={c.need} /></div>
          <div><h2 className="mb-5 text-xl font-bold">{c.safeTitle}</h2><Checklist items={c.safe} /></div>
        </div>
      </Section>
      <CtaBand title={c.cta} to="/register?role=VOLUNTEER" action={c.ctaAction} />
    </>
  )
}

// ---------------------------------------------------------------- about

export function AboutPage() {
  const { pick } = useI18n()
  const c = pick({
    en: {
      eyebrow: 'About', title: 'Save food. Connect communities. Reduce waste.',
      lead: 'A large share of the food cooked in Indian cities every day is thrown away while people nearby go hungry. Most of it is not lost for lack of goodwill, but for lack of a fast, trusted way to move it in the few hours it stays fresh.',
      missionTitle: 'What we believe',
      mission: [
        { title: 'Speed is safety', body: 'Surplus cooked food has hours, not days. Every part of FoodRescue is designed to shorten the time from listing to plate.' },
        { title: 'Trust has to be earned', body: 'Organizations and volunteers are verified, listings are checked, and everyone can rate and report. We would rather say no than risk someone’s health.' },
        { title: 'Dignity for everyone', body: 'Recipients get food that is fit to eat and described honestly. Home donors are shown by first name only, and nobody’s exact address is public.' },
        { title: 'Open numbers', body: 'Our impact is counted from confirmed deliveries only, and the method is public.' },
      ],
      whoTitle: 'Who it is for',
      who: [
        { title: 'Donors', body: 'Restaurants, caterers, hotels, canteens, shops, event hosts and households.' },
        { title: 'Organizations', body: 'NGOs, shelters, community kitchens and institutions that feed people.' },
        { title: 'Volunteers', body: 'Anyone with an hour and a way to get around their city.' },
      ],
      impact: 'See our impact', contact: 'Contact us',
      cta: 'Be part of it', ctaAction: 'Join FoodRescue',
    },
    hi: {
      eyebrow: 'हमारे बारे में', title: 'भोजन बचाएँ। समुदायों को जोड़ें। बर्बादी घटाएँ।',
      lead: 'भारतीय शहरों में रोज़ पकने वाले भोजन का बड़ा हिस्सा फेंक दिया जाता है, जबकि पास ही लोग भूखे रहते हैं। ज़्यादातर भोजन नेक नीयत की कमी से नहीं, बल्कि कुछ घंटों में उसे भरोसे से पहुँचाने के तेज़ तरीक़े की कमी से बर्बाद होता है।',
      missionTitle: 'हम क्या मानते हैं',
      mission: [
        { title: 'तेज़ी ही सुरक्षा है', body: 'बचे पके भोजन के पास दिन नहीं, घंटे होते हैं। FoodRescue का हर हिस्सा लिस्टिंग से थाली तक का समय घटाने के लिए बना है।' },
        { title: 'भरोसा कमाना पड़ता है', body: 'संस्थाओं और स्वयंसेवकों का सत्यापन होता है, लिस्टिंग जाँची जाती है, और हर कोई रेटिंग और रिपोर्ट कर सकता है। किसी की सेहत से जोखिम लेने से अच्छा है मना कर देना।' },
        { title: 'सबका सम्मान', body: 'प्राप्तकर्ताओं को खाने योग्य और ईमानदारी से बताया गया भोजन मिलता है। घर के दाताओं का केवल पहला नाम दिखता है, और किसी का सटीक पता सार्वजनिक नहीं होता।' },
        { title: 'खुले आँकड़े', body: 'हमारा प्रभाव केवल पुष्टि हुई डिलीवरी से गिना जाता है, और तरीक़ा सार्वजनिक है।' },
      ],
      whoTitle: 'यह किनके लिए है',
      who: [
        { title: 'दाता', body: 'रेस्तराँ, कैटरर, होटल, कैंटीन, दुकानें, आयोजक और घर।' },
        { title: 'संस्थाएँ', body: 'एनजीओ, आश्रय गृह, सामुदायिक रसोई और लोगों को भोजन देने वाले संस्थान।' },
        { title: 'स्वयंसेवक', body: 'जिसके पास एक घंटा और शहर में आने-जाने का साधन हो।' },
      ],
      impact: 'हमारा प्रभाव देखें', contact: 'संपर्क करें',
      cta: 'इसका हिस्सा बनें', ctaAction: 'FoodRescue से जुड़ें',
    },
  })
  return (
    <>
      <PageHero icon={Heart} tone="blush" eyebrow={c.eyebrow} title={c.title} lead={c.lead}>
        <ButtonLink to="/impact" size="lg">{c.impact}</ButtonLink>
        <ButtonLink to="/contact" size="lg" variant="secondary">{c.contact}</ButtonLink>
      </PageHero>
      <Section title={c.missionTitle}><FeatureGrid cols={2} items={c.mission} icons={[Timer, ShieldCheck, Users, Scale]} /></Section>
      <Section muted title={c.whoTitle}><FeatureGrid items={c.who} icons={[HandHeart, Building2, Truck]} /></Section>
      <CtaBand title={c.cta} to="/register" action={c.ctaAction} />
    </>
  )
}
