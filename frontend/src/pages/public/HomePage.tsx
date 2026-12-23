import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Milk } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DonationCard } from '../../components/DonationCard'
import { ButtonLink, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { get } from '../../lib/api'
import { cx, formatNumber, formatTime } from '../../lib/format'
import type { Donation, Page } from '../../lib/types'

const copy = {
  en: {
    h1a: 'Good food should feed people,',
    h1b: 'not landfills.',
    lead: 'Restaurants, caterers and homes share what is left over. NGOs and volunteers nearby collect it while it is still fresh.',
    ctaDonate: 'Donate surplus food',
    ctaFind: 'Find food near you',
    ticket: 'Waiting to be collected',
    catTitle: 'What can you rescue today?',
    urgentTitle: 'Collect these first',
    urgentSub: 'Closest to their pickup deadline right now.',
    urgentEmpty: 'Nothing urgent right now. New listings appear here as soon as they are posted.',
    storyTitle: 'How 40 plates of biryani find a home',
    storySub: 'An example rescue, from kitchen to dinner.',
    story: [
      { time: '2:10 pm', title: 'The kitchen lists it', body: 'Lunch is over and 40 servings are left. The cook posts them with a pickup deadline. Safety checks run at once.' },
      { time: '2:25 pm', title: 'An NGO reserves it', body: 'Nearby NGOs get an alert. The best match by distance, diet and capacity reserves all 40.' },
      { time: '3:00 pm', title: 'A volunteer picks it up', body: 'A verified volunteer accepts the trip and collects the sealed trays.' },
      { time: '3:35 pm', title: 'Dinner is served', body: 'The NGO confirms delivery. The kitchen sees where its food went.' },
    ],
    roles: [
      { to: '/donors', title: 'I have food', body: 'For restaurants, caterers, hotels, shops, offices and homes.', action: 'Donate food' },
      { to: '/ngos', title: 'I feed people', body: 'For NGOs, shelters and recipients who need timely, matched food.', action: 'Get food' },
      { to: '/volunteer', title: 'I can deliver', body: 'Give an hour on your bike or in your car.', action: 'Volunteer' },
    ],
    safetyTitle: 'Fresh, checked, and safe to share',
    safetyBody: 'Every listing is checked for holding time, storage, best-before date and allergens. Our team reviews home-cooked food, and verifies organizations and volunteers.',
    safetyLink: 'Read our food-safety rules',
    ctaTitle: 'Extra food today?',
    ctaBody: 'List it in about a minute.',
  },
  hi: {
    h1a: 'अच्छा भोजन लोगों का पेट भरे,',
    h1b: 'कूड़ेदान का नहीं।',
    lead: 'रेस्तराँ, कैटरर और घर अपना बचा भोजन बाँटते हैं। पास के एनजीओ और स्वयंसेवक उसे ताज़ा रहते ही उठा लेते हैं।',
    ctaDonate: 'बचा भोजन दान करें',
    ctaFind: 'पास का भोजन खोजें',
    ticket: 'उठाए जाने के इंतज़ार में',
    catTitle: 'आज आप क्या बचाएँगे?',
    urgentTitle: 'इन्हें पहले उठाएँ',
    urgentSub: 'जिनका पिकअप समय अभी सबसे पास है।',
    urgentEmpty: 'अभी कुछ भी अति आवश्यक नहीं है। नई लिस्टिंग डलते ही यहाँ दिखेगी।',
    storyTitle: 'बिरयानी की 40 प्लेटें कैसे सही जगह पहुँचती हैं',
    storySub: 'रसोई से रात के खाने तक, एक उदाहरण।',
    story: [
      { time: 'दोपहर 2:10', title: 'रसोई लिस्ट करती है', body: 'लंच के बाद 40 प्लेटें बची हैं। रसोइया पिकअप समय के साथ उन्हें डालता है। सुरक्षा जाँच तुरंत होती है।' },
      { time: 'दोपहर 2:25', title: 'एनजीओ आरक्षित करता है', body: 'पास के एनजीओ को सूचना मिलती है। दूरी, आहार और क्षमता में सबसे सही एनजीओ सभी 40 आरक्षित करता है।' },
      { time: 'दोपहर 3:00', title: 'स्वयंसेवक उठाता है', body: 'एक सत्यापित स्वयंसेवक बंद ट्रे लेकर निकलता है।' },
      { time: 'दोपहर 3:35', title: 'खाना परोसा जाता है', body: 'एनजीओ डिलीवरी की पुष्टि करता है। रसोई देख पाती है कि भोजन कहाँ पहुँचा।' },
    ],
    roles: [
      { to: '/donors', title: 'मेरे पास भोजन है', body: 'रेस्तराँ, कैटरर, होटल, दुकानों, दफ़्तरों और घरों के लिए।', action: 'भोजन दान करें' },
      { to: '/ngos', title: 'मैं लोगों को खिलाता हूँ', body: 'एनजीओ, आश्रय गृहों और प्राप्तकर्ताओं के लिए।', action: 'भोजन पाएँ' },
      { to: '/volunteer', title: 'मैं पहुँचा सकता हूँ', body: 'अपनी बाइक या कार से एक घंटा दें।', action: 'स्वयंसेवक बनें' },
    ],
    safetyTitle: 'ताज़ा, जाँचा हुआ और सुरक्षित',
    safetyBody: 'हर लिस्टिंग के रखने के समय, भंडारण, बेस्ट-बिफ़ोर तारीख़ और एलर्जी कारकों की जाँच होती है। घर के बने भोजन को हमारी टीम देखती है, और संस्थाओं व स्वयंसेवकों का सत्यापन करती है।',
    safetyLink: 'हमारे खाद्य सुरक्षा नियम पढ़ें',
    ctaTitle: 'आज भोजन बचा है?',
    ctaBody: 'लगभग एक मिनट में लिस्ट करें।',
  },
}

const CATEGORY_TILES = [
  { id: 'PREPARED_MEALS', photo: 'dal', color: 'bg-tomato-500 text-white' },
  { id: 'FRUITS', photo: 'fruits', color: 'bg-turmeric-400 text-plum-950' },
  { id: 'VEGETABLES', photo: 'vegetables', color: 'bg-brand-600 text-white' },
  { id: 'BAKERY', photo: 'bakery', color: 'bg-blush-300 text-plum-950' },
  { id: 'PACKAGED_GROCERIES', photo: 'groceries', color: 'bg-sky-300 text-plum-950' },
  { id: 'DAIRY', photo: null, color: 'bg-plum-800 text-white' },
]
const STORY_COLORS = ['bg-tomato-500 text-white', 'bg-turmeric-400 text-plum-950', 'bg-sky-300 text-plum-950', 'bg-brand-300 text-plum-950']
const ROLE_COLORS = ['bg-tomato-600 text-white', 'bg-brand-700 text-white', 'bg-sky-300 text-plum-950']

export function HomePage() {
  const { t, tx, pick, lang } = useI18n()
  const c = pick(copy)
  const urgent = useQuery({
    queryKey: ['public', 'donations', 'home-urgent'],
    queryFn: () => get<Page<Donation>>('/api/public/donations', { sort: 'deadline', size: 6 }),
  })
  const items = urgent.data?.items ?? []
  // The hero shows biryani, so prefer a live biryani listing on its ticket.
  const ticket = items.find((d) => /biryani/i.test(d.title)) ?? items[0]

  return (
    <>
      {/* Hero */}
      <section className="overflow-hidden bg-turmeric-400">
        <div className="mx-auto grid max-w-7xl items-center px-4 sm:px-6 lg:min-h-[38rem] lg:grid-cols-[1.1fr_1fr] lg:px-8">
          <div className="relative z-10 pt-10 lg:py-16">
            <h1 className={cx('text-5xl font-extrabold text-balance text-plum-950 sm:text-7xl xl:text-[5.5rem]',
              lang === 'hi' ? 'leading-[1.15] sm:leading-[1.15] xl:leading-[1.15]' : 'leading-[0.95] sm:leading-[0.95] xl:leading-[0.95]')}>
              {c.h1a} <span className="text-tomato-700">{c.h1b}</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-pretty text-plum-950 sm:text-xl">{c.lead}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink to="/dashboard/donations/new" size="lg">{c.ctaDonate}</ButtonLink>
              <ButtonLink to="/donations" size="lg" variant="dark">{c.ctaFind}</ButtonLink>
            </div>
          </div>
          <div className="relative -mb-24 mt-8 lg:mt-0 lg:-mr-24 lg:mb-0">
            <img src="/food/plate.webp" alt="" width={800} height={800} fetchPriority="high"
              className="mx-auto w-full max-w-md drop-shadow-[0_24px_30px_rgb(59_18_53/0.35)] lg:max-w-none" />
            {ticket && (
              <Link to={`/donations/${ticket.id}`}
                className="absolute top-6 left-0 w-60 -rotate-3 rounded-2xl bg-white p-4 shadow-lift transition-transform hover:rotate-0 lg:top-auto lg:bottom-16 lg:-left-6">
                <span className="text-sm font-semibold text-tomato-700">{c.ticket}</span>
                <span className="mt-0.5 block font-display text-xl leading-tight font-bold">{ticket.title}</span>
                <span className="mt-1 block text-sm">
                  {formatNumber(ticket.availableQuantity, lang, 2)} {tx(`unit.${ticket.unit}`)} · {ticket.city}
                </span>
                <span className="mt-2 block border-t border-dashed border-line pt-2 text-sm">
                  {t('donation.collectByTime', { time: formatTime(ticket.collectBy, lang) })}
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="relative z-10 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold sm:text-4xl">{c.catTitle}</h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORY_TILES.map((k) => (
              <li key={k.id}>
                <Link to={`/donations?category=${k.id}`} className={cx('group flex h-full flex-col overflow-hidden rounded-3xl', k.color)}>
                  <span className="px-4 pt-4 font-display text-lg leading-tight font-bold">{tx(`category.${k.id}`)}</span>
                  <span className="mt-auto flex justify-end pt-5">
                    {k.photo ? (
                      <img src={`/food/${k.photo}.webp`} alt="" loading="lazy" className="-mr-4 -mb-4 size-28 rounded-full object-cover transition-transform duration-300 group-hover:scale-110" />
                    ) : (
                      <Milk className="mr-3 mb-3 size-20 text-turmeric-300 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.4} aria-hidden />
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Urgent listings */}
      <section className="bg-canvas">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold sm:text-5xl">{c.urgentTitle}</h2>
              <p className="mt-1 text-lg text-muted">{c.urgentSub}</p>
            </div>
            <ButtonLink to="/donations" variant="secondary">{t('common.viewAll')} <ArrowRight className="size-4" /></ButtonLink>
          </div>
          <div className="mt-8">
            {urgent.isPending ? (
              <div className="flex justify-center py-10"><Spinner /></div>
            ) : items.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.slice(0, 3).map((d) => <DonationCard key={d.id} d={d} />)}
              </div>
            ) : (
              <p className="rounded-card bg-white p-8 text-center text-muted">{c.urgentEmpty}</p>
            )}
          </div>
        </div>
      </section>

      {/* An example rescue */}
      <section className="bg-plum-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <h2 className="max-w-3xl text-4xl leading-none font-bold text-balance text-white sm:text-6xl">{c.storyTitle}</h2>
          <p className="mt-3 text-lg text-plum-200">{c.storySub}</p>
          <ol className="mt-12 grid gap-8 lg:grid-cols-4 lg:gap-0">
            {c.story.map((s, i) => (
              <li key={s.title} className="relative border-l-4 border-plum-700 pl-6 lg:border-t-4 lg:border-l-0 lg:pt-8 lg:pr-8 lg:pl-0">
                <span className={cx('inline-block rounded-full px-3 py-1 text-sm font-bold lg:absolute lg:-top-4', STORY_COLORS[i])}>{s.time}</span>
                <h3 className="mt-2 text-2xl font-bold text-white">{s.title}</h3>
                <p className="mt-1 text-pretty text-plum-100">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Roles */}
      <section className="grid lg:grid-cols-3">
        {c.roles.map((r, i) => (
          <Link key={r.to} to={r.to} className={cx('group flex flex-col px-6 py-12 sm:px-10 lg:min-h-80 lg:py-14', ROLE_COLORS[i])}>
            <h2 className="text-4xl font-bold text-inherit sm:text-5xl">{r.title}</h2>
            <p className="mt-2 max-w-sm text-lg text-pretty">{r.body}</p>
            <span className="mt-auto inline-flex items-center gap-2 pt-8 text-lg font-bold underline decoration-2 underline-offset-4">
              {r.action} <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </section>

      {/* Safety */}
      <section className="grid bg-white lg:grid-cols-2">
        <img src="/food/vegetables.webp" alt="" loading="lazy" className="h-64 w-full object-cover lg:h-full" />
        <div className="px-4 py-14 sm:px-10 lg:py-24">
          <h2 className="max-w-lg text-4xl leading-none font-bold text-balance sm:text-5xl">{c.safetyTitle}</h2>
          <p className="mt-4 max-w-lg text-lg text-pretty text-muted">{c.safetyBody}</p>
          <ButtonLink to="/food-safety" variant="secondary" className="mt-7">{c.safetyLink}</ButtonLink>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="bg-turmeric-400">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <h2 className="text-5xl leading-none font-extrabold text-plum-950 sm:text-6xl">{c.ctaTitle}</h2>
            <p className="mt-2 text-xl text-plum-950">{c.ctaBody}</p>
          </div>
          <ButtonLink to="/dashboard/donations/new" size="lg">{t('nav.donateFood')} <ArrowRight className="size-5" /></ButtonLink>
        </div>
      </section>
    </>
  )
}
