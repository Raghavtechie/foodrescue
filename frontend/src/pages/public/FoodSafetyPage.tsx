import { ShieldCheck, Snowflake, Sun, ThermometerSnowflake } from 'lucide-react'
import { Checklist, PageHero, Section } from '../../components/Content'
import { Alert, Card } from '../../components/ui'
import { useI18n } from '../../i18n'

// The numbers here must match backend SafetyCheckService (holding times, review rules).

export function FoodSafetyPage() {
  const { pick } = useI18n()
  const c = pick({
    en: {
      eyebrow: 'Food safety', title: 'Safety comes before speed',
      lead: 'These are the rules every listing is checked against. They follow common food-safety practice in India, but automatic checks are screening, not certification: everyone who handles food must still use their judgement.',
      holdTitle: 'Cooked food: how long it can wait',
      holdSub: 'Counted from the time the food was cooked to the collection deadline. A listing outside these limits cannot be published.',
      hold: [
        { icon: Sun, label: 'Room temperature', value: '4 hours' },
        { icon: ThermometerSnowflake, label: 'Refrigerated (below 5 °C)', value: '24 hours' },
        { icon: Snowflake, label: 'Frozen (−18 °C or colder)', value: '72 hours' },
      ],
      checksTitle: 'What is checked automatically',
      checks: [
        'The preparation time is real (not in the future) and the collection deadline is at least 30 minutes away',
        'The food type matches the category (for example, prepared meals are marked as cooked food)',
        'Cooked food can be collected within its holding time, and the donor has confirmed the hygiene checklist',
        'Packaged food has a best-before date, is within it, and is collected before it; a warning is shown if it is within a day',
        'Fresh dairy is refrigerated; shelf-stable dairy at room temperature is only accepted sealed',
        'Cooked non-vegetarian food at room temperature is flagged as high-risk, to collect as early as possible',
        'Allergens are declared; if not, recipients are told that allergens are unconfirmed',
      ],
      reviewTitle: 'When a person reviews a listing first',
      review: [
        'Food from home kitchens (household donors)',
        'Businesses that are not verified yet, or have no FSSAI licence on file',
        'Very large listings (more than about 500 kg)',
      ],
      donorTitle: 'Donors: before you list',
      donor: [
        'Only share food that has not been served to anyone and has not been reheated more than once',
        'Keep hot food hot (above 60 °C) or cool it quickly and refrigerate it; do not leave it out',
        'Pack food in clean, covered, food-grade containers and label it with the dish and time cooked',
        'Declare allergens honestly, including nuts, milk, gluten and eggs',
      ],
      receiverTitle: 'Collectors and recipients: at pickup',
      receiver: [
        'Look, smell and check temperature; refuse food that seems spoiled, and report it',
        'Carry food in clean, closed containers; keep cold food cold on the way',
        'Serve cooked food as soon as possible and do not store it again for later',
        'Check the allergen list before serving people with allergies',
      ],
      emergency: 'If anyone feels unwell after eating donated food, get medical help first. Then report it from the listing or mission page so our team can act quickly.',
    },
    hi: {
      eyebrow: 'खाद्य सुरक्षा', title: 'जल्दी से पहले सुरक्षा',
      lead: 'हर लिस्टिंग इन नियमों पर जाँची जाती है। ये भारत में प्रचलित खाद्य सुरक्षा तरीक़ों पर आधारित हैं, पर स्वचालित जाँच केवल छँटाई है, प्रमाणपत्र नहीं: भोजन सँभालने वाले हर व्यक्ति को अपनी समझ भी इस्तेमाल करनी चाहिए।',
      holdTitle: 'पका भोजन: कितनी देर रुक सकता है',
      holdSub: 'पकने के समय से उठाने की समय-सीमा तक गिना जाता है। इन सीमाओं से बाहर की लिस्टिंग प्रकाशित नहीं हो सकती।',
      hold: [
        { icon: Sun, label: 'कमरे का तापमान', value: '4 घंटे' },
        { icon: ThermometerSnowflake, label: 'फ़्रिज में (5 °C से कम)', value: '24 घंटे' },
        { icon: Snowflake, label: 'जमा हुआ (−18 °C या कम)', value: '72 घंटे' },
      ],
      checksTitle: 'अपने-आप क्या जाँचा जाता है',
      checks: [
        'बनने का समय सही है (भविष्य का नहीं) और उठाने की समय-सीमा कम से कम 30 मिनट आगे है',
        'भोजन का प्रकार श्रेणी से मेल खाता है (जैसे तैयार खाना पका भोजन चिह्नित है)',
        'पका भोजन रखने की समय-सीमा में उठाया जा सकता है, और दाता ने स्वच्छता सूची की पुष्टि की है',
        'पैकेट वाले भोजन पर बेस्ट-बिफ़ोर तारीख़ है, वह निकली नहीं, और उससे पहले उठाया जाएगा; एक दिन से कम बचा हो तो चेतावनी',
        'ताज़ा दूध-उत्पाद फ़्रिज में है; कमरे के तापमान पर केवल सील बंद लंबे समय चलने वाले उत्पाद',
        'कमरे के तापमान पर रखा पका मांसाहारी भोजन जोखिम भरा चिह्नित होता है, जल्द से जल्द उठाने के लिए',
        'एलर्जी कारक बताए गए हैं; नहीं तो प्राप्तकर्ताओं को बताया जाता है कि एलर्जी की पुष्टि नहीं है',
      ],
      reviewTitle: 'कब कोई व्यक्ति पहले लिस्टिंग देखता है',
      review: ['घर की रसोई का भोजन (घरेलू दाता)', 'जो व्यवसाय अभी सत्यापित नहीं हैं, या जिनका FSSAI लाइसेंस दर्ज नहीं है', 'बहुत बड़ी लिस्टिंग (लगभग 500 किलो से ज़्यादा)'],
      donorTitle: 'दाता: लिस्ट करने से पहले',
      donor: [
        'केवल वही भोजन दें जो किसी को परोसा नहीं गया और एक से ज़्यादा बार गरम नहीं किया गया',
        'गरम भोजन गरम रखें (60 °C से ऊपर) या जल्दी ठंडा करके फ़्रिज में रखें; बाहर न छोड़ें',
        'साफ़, ढके, खाद्य-योग्य डिब्बों में पैक करें और व्यंजन व पकने का समय लिखें',
        'एलर्जी कारक ईमानदारी से बताएँ, जैसे मेवे, दूध, ग्लूटेन और अंडे',
      ],
      receiverTitle: 'उठाने वाले और प्राप्तकर्ता: पिकअप पर',
      receiver: [
        'देखें, सूँघें और तापमान जाँचें; ख़राब लगे तो न लें, और रिपोर्ट करें',
        'साफ़, बंद डिब्बों में ले जाएँ; ठंडा भोजन रास्ते में ठंडा रखें',
        'पका भोजन जल्द से जल्द परोसें, बाद के लिए फिर से न रखें',
        'एलर्जी वाले लोगों को परोसने से पहले एलर्जी सूची देखें',
      ],
      emergency: 'दान किया भोजन खाकर किसी की तबीयत बिगड़े तो पहले डॉक्टरी मदद लें। फिर लिस्टिंग या मिशन पेज से रिपोर्ट करें ताकि हमारी टीम जल्दी कार्रवाई कर सके।',
    },
  })
  return (
    <>
      <PageHero icon={ShieldCheck} tone="leaf" eyebrow={c.eyebrow} title={c.title} lead={c.lead} />
      <Section title={c.holdTitle} sub={c.holdSub}>
        <div className="grid gap-4 sm:grid-cols-3">
          {c.hold.map(({ icon: Icon, label, value }) => (
            <Card key={label} className="p-6">
              <Icon className="size-6 text-brand-600" />
              <p className="mt-4 text-3xl font-bold">{value}</p>
              <p className="mt-1 text-sm text-muted">{label}</p>
            </Card>
          ))}
        </div>
      </Section>
      <Section muted title={c.checksTitle}><Checklist items={c.checks} /></Section>
      <Section title={c.reviewTitle}><Checklist items={c.review} /></Section>
      <Section muted>
        <div className="grid gap-10 md:grid-cols-2">
          <div><h2 className="mb-5 text-xl font-bold">{c.donorTitle}</h2><Checklist items={c.donor} /></div>
          <div><h2 className="mb-5 text-xl font-bold">{c.receiverTitle}</h2><Checklist items={c.receiver} /></div>
        </div>
      </Section>
      <Section><Alert tone="warning">{c.emergency}</Alert></Section>
    </>
  )
}
