import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Bike, Building2, HandHeart, HeartHandshake, MapPinned, ShieldCheck, Soup, Timer, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DonationCard } from '../../components/DonationCard'
import { ButtonLink, Card, SectionTitle, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { get } from '../../lib/api'
import { compactNumber } from '../../lib/format'
import { usePublicImpact } from '../../lib/publicQueries'
import type { Donation, Page } from '../../lib/types'

const copy = {
  en: {
    eyebrow: 'Food redistribution for India',
    h1a: 'Good food should feed people,',
    h1b: 'not landfills.',
    lead: 'FoodRescue connects restaurants, caterers, events and homes that have surplus food with NGOs, shelters and volunteers nearby, so it is eaten while it is still fresh and safe.',
    ctaDonate: 'Donate surplus food',
    ctaFind: 'Find food near you',
    liveTitle: 'Rescued on FoodRescue',
    urgentTitle: 'Needs collecting soon',
    urgentSub: 'The listings closest to their pickup deadline. Verified NGOs and recipients can reserve them.',
    urgentEmpty: 'Nothing urgent right now. New listings appear here as soon as they are posted.',
    howEyebrow: 'How it works',
    howTitle: 'From surplus to served, in hours',
    steps: [
      { title: 'List it in a minute', body: 'Donors post what they have, how much, and when it must be collected. Safety checks run automatically.' },
      { title: 'Matched nearby', body: 'Nearby NGOs and recipients are alerted, ranked by distance, urgency, diet and capacity, and reserve what they can use.' },
      { title: 'Picked up and delivered', body: 'They collect it themselves or a verified volunteer does, with live status updates until it is received.' },
    ],
    rolesTitle: 'Everyone has a part to play',
    roles: [
      { to: '/donors', title: 'Donors', body: 'Restaurants, caterers, hotels, shops, offices and households with extra food.' },
      { to: '/ngos', title: 'NGOs and recipients', body: 'Get timely, matched food for the people you serve, with no paperwork per pickup.' },
      { to: '/volunteer', title: 'Volunteers', body: 'Give an hour on your bike or car and bring food where it is needed most.' },
    ],
    learnMore: 'Learn more',
    safetyTitle: 'Safety comes before speed',
    safetyBody: 'Every listing passes automatic checks on holding time, storage, best-before dates and allergens. Home-cooked and unverified listings are reviewed by our team. Organizations and volunteers are verified before they get full access.',
    safetyLink: 'Read our food-safety rules',
    ctaTitle: 'Have extra food today?',
    ctaBody: 'It takes about a minute to list it. Someone nearby could be eating it within the hour.',
  },
  hi: {
    eyebrow: 'भारत के लिए भोजन पुनर्वितरण',
    h1a: 'अच्छा भोजन लोगों का पेट भरे,',
    h1b: 'कूड़ेदान का नहीं।',
    lead: 'FoodRescue रेस्तराँ, कैटरर, आयोजनों और घरों के बचे भोजन को पास के एनजीओ, आश्रय गृहों और स्वयंसेवकों से जोड़ता है, ताकि वह ताज़ा और सुरक्षित रहते हुए खाया जाए।',
    ctaDonate: 'बचा भोजन दान करें',
    ctaFind: 'पास का भोजन खोजें',
    liveTitle: 'FoodRescue पर अब तक बचाया गया',
    urgentTitle: 'जल्दी उठाना ज़रूरी',
    urgentSub: 'जिन लिस्टिंग का पिकअप समय सबसे पास है। सत्यापित एनजीओ और प्राप्तकर्ता इन्हें आरक्षित कर सकते हैं।',
    urgentEmpty: 'अभी कुछ भी अति आवश्यक नहीं है। नई लिस्टिंग डलते ही यहाँ दिखेगी।',
    howEyebrow: 'यह कैसे काम करता है',
    howTitle: 'बचे भोजन से परोसी थाली तक, कुछ ही घंटों में',
    steps: [
      { title: 'एक मिनट में लिस्ट करें', body: 'दाता बताते हैं कि क्या है, कितना है और कब तक उठाना है। सुरक्षा जाँच अपने-आप होती है।' },
      { title: 'पास में मिलान', body: 'पास के एनजीओ और प्राप्तकर्ताओं को सूचना जाती है, दूरी, जल्दी, आहार और क्षमता के आधार पर, और वे ज़रूरत भर आरक्षित करते हैं।' },
      { title: 'उठाया और पहुँचाया', body: 'वे ख़ुद उठाते हैं या कोई सत्यापित स्वयंसेवक, और पहुँचने तक हर कदम की जानकारी मिलती है।' },
    ],
    rolesTitle: 'हर किसी की अपनी भूमिका है',
    roles: [
      { to: '/donors', title: 'दाता', body: 'रेस्तराँ, कैटरर, होटल, दुकानें, दफ़्तर और घर जिनके पास अतिरिक्त भोजन है।' },
      { to: '/ngos', title: 'एनजीओ और प्राप्तकर्ता', body: 'जिनकी आप सेवा करते हैं, उनके लिए समय पर, सही मिलान वाला भोजन पाएँ।' },
      { to: '/volunteer', title: 'स्वयंसेवक', body: 'अपनी बाइक या कार से एक घंटा दें और भोजन वहाँ पहुँचाएँ जहाँ सबसे ज़्यादा ज़रूरत है।' },
    ],
    learnMore: 'और जानें',
    safetyTitle: 'जल्दी से पहले सुरक्षा',
    safetyBody: 'हर लिस्टिंग की रखने के समय, भंडारण, बेस्ट-बिफ़ोर तारीख़ और एलर्जी कारकों की स्वचालित जाँच होती है। घर का बना और असत्यापित दाताओं का भोजन हमारी टीम देखती है। संस्थाओं और स्वयंसेवकों का पूरी पहुँच से पहले सत्यापन होता है।',
    safetyLink: 'हमारे खाद्य सुरक्षा नियम पढ़ें',
    ctaTitle: 'आज भोजन बचा है?',
    ctaBody: 'लिस्ट करने में लगभग एक मिनट लगता है। पास में कोई घंटे भर में उसे खा सकता है।',
  },
}

export function HomePage() {
  const { t, pick, lang } = useI18n()
  const c = pick(copy)
  const impact = usePublicImpact()
  const urgent = useQuery({
    queryKey: ['public', 'donations', 'home-urgent'],
    queryFn: () => get<Page<Donation>>('/api/public/donations', { sort: 'deadline', size: 3 }),
  })

  const totals = impact.data?.impact.allTime
  const stats = [
    { icon: Soup, value: totals?.meals, label: t('impact.meals') },
    { icon: Truck, value: totals?.kg, label: t('impact.kg') },
    { icon: Building2, value: impact.data?.verifiedNgos, label: t('impact.ngos') },
    { icon: Bike, value: impact.data?.activeVolunteers30Days, label: t('impact.volunteers') },
  ]
  const stepIcons = [Timer, MapPinned, Truck]
  const roleIcons = [HandHeart, Building2, Bike]

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-white">
        <div aria-hidden className="pointer-events-none absolute -top-40 -right-40 size-[36rem] rounded-full bg-brand-100/60 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pt-24">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-brand-800 shadow-sm ring-1 ring-brand-100">
              <HeartHandshake className="size-4" /> {c.eyebrow}
            </p>
            <h1 className="mt-5 text-4xl leading-[1.08] font-extrabold text-balance sm:text-5xl lg:text-6xl">
              {c.h1a} <span className="text-brand-600">{c.h1b}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-pretty text-muted">{c.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/dashboard/donations/new" size="lg">{c.ctaDonate} <ArrowRight className="size-5" /></ButtonLink>
              <ButtonLink to="/donations" size="lg" variant="secondary">{c.ctaFind}</ButtonLink>
            </div>
            <p className="mt-6 text-sm font-medium text-brand-800">{t('brand.tagline')}</p>
          </div>

          <Card className="animate-fade-up p-6 sm:p-8 [animation-delay:120ms]">
            <p className="text-sm font-semibold text-muted">{c.liveTitle}</p>
            <dl className="mt-5 grid grid-cols-2 gap-5">
              {stats.map(({ icon: Icon, value, label }) => (
                <div key={label} className="rounded-2xl bg-canvas p-4">
                  <Icon className="size-5 text-brand-600" aria-hidden />
                  <dd className="mt-3 text-3xl font-bold tabular-nums">
                    {impact.isPending ? <Spinner className="size-5" /> : compactNumber(value ?? 0, lang)}
                  </dd>
                  <dt className="mt-0.5 text-sm text-muted">{label}</dt>
                </div>
              ))}
            </dl>
            <Link to="/impact" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
              {t('impact.method')} <ArrowRight className="size-4" />
            </Link>
          </Card>
        </div>
      </section>

      {/* Urgent listings */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle title={c.urgentTitle} sub={c.urgentSub} />
          <ButtonLink to="/donations" variant="secondary">{t('common.viewAll')} <ArrowRight className="size-4" /></ButtonLink>
        </div>
        <div className="mt-8">
          {urgent.isPending ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : urgent.data && urgent.data.items.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {urgent.data.items.map((d) => <DonationCard key={d.id} d={d} />)}
            </div>
          ) : (
            <p className="rounded-card bg-canvas p-8 text-center text-muted">{c.urgentEmpty}</p>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-canvas py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionTitle center eyebrow={c.howEyebrow} title={c.howTitle} />
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {c.steps.map((s, i) => {
              const Icon = stepIcons[i]
              return (
                <li key={s.title} className="relative rounded-card bg-white p-7 shadow-card ring-1 ring-line/70">
                  <span className="absolute top-6 right-6 text-5xl font-extrabold text-brand-50">{i + 1}</span>
                  <span className="inline-flex rounded-2xl bg-brand-700 p-3 text-white"><Icon className="size-6" /></span>
                  <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-muted">{s.body}</p>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* Roles */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <SectionTitle center title={c.rolesTitle} />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {c.roles.map((r, i) => {
            const Icon = roleIcons[i]
            return (
              <Link key={r.to} to={r.to} className="group rounded-card p-7 ring-1 ring-line transition hover:bg-brand-50 hover:ring-brand-200">
                <Icon className="size-8 text-brand-600" />
                <h3 className="mt-4 text-lg font-semibold">{r.title}</h3>
                <p className="mt-2 text-muted">{r.body}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                  {c.learnMore} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Safety */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-8 rounded-card bg-brand-50 p-8 ring-1 ring-brand-100 sm:p-12 md:grid-cols-[auto_1fr]">
          <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-card"><ShieldCheck className="size-8" /></span>
          <div>
            <h2 className="text-2xl font-bold">{c.safetyTitle}</h2>
            <p className="mt-2 max-w-3xl text-muted">{c.safetyBody}</p>
            <Link to="/food-safety" className="mt-4 inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">{c.safetyLink} <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand-800">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <h2 className="text-3xl font-bold text-white">{c.ctaTitle}</h2>
            <p className="mt-2 text-brand-100">{c.ctaBody}</p>
          </div>
          <ButtonLink to="/dashboard/donations/new" variant="light" size="lg">{t('nav.donateFood')} <ArrowRight className="size-5" /></ButtonLink>
        </div>
      </section>
    </>
  )
}
