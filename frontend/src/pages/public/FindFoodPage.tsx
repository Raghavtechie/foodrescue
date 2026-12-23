import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LayoutGrid, LocateFixed, Map as MapIcon, Search, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DonationCard, DeadlineText } from '../../components/DonationCard'
import { useGeolocation } from '../../components/LocationPicker'
import { MapView, urgencyTone, type MapMarker } from '../../components/MapView'
import { Button, EmptyState, ErrorState, PageHeader, Pagination, Segmented, SelectInput, Spinner, inputClass } from '../../components/ui'
import { useI18n } from '../../i18n'
import { get } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { formatNumber } from '../../lib/format'
import { CATEGORIES, DIETS, isRequester, type Donation, type Page } from '../../lib/types'

const RADII = [2, 5, 10, 25, 50, 100]
const HOURS = [2, 6, 12, 24, 48]
const SORTS = ['deadline', 'distance', 'newest', 'match'] as const

/** Reads the filters from the URL, so a search can be bookmarked or shared. */
function useFilters() {
  const [params, setParams] = useSearchParams()
  const f = {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    diet: params.get('diet') ?? '',
    withinHours: params.get('withinHours') ?? '',
    urgency: params.get('urgency') ?? '',
    sort: params.get('sort') ?? '',
    lat: params.get('lat'),
    lng: params.get('lng'),
    radiusKm: params.get('radiusKm') ?? '10',
    page: Math.max(0, Number(params.get('page') ?? 0) || 0),
    view: params.get('view') === 'map' ? 'map' : 'list',
  } as const
  const update = (changes: Record<string, string | number | null>, keepPage = false) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(changes)) {
        if (v === null || v === '') next.delete(k)
        else next.set(k, String(v))
      }
      if (!keepPage && !('page' in changes)) next.delete('page')
      return next
    }, { replace: true })
  }
  return { f, update }
}

export function FindFoodPage() {
  const { t, tx, pick, lang } = useI18n()
  const { user } = useAuth()
  const { f, update } = useFilters()
  const geo = useGeolocation()
  const [q, setQ] = useState(f.q)
  const [showFilters, setShowFilters] = useState(false)
  // Keep the search box in step when the URL changes (back button, cleared filters), without an effect.
  const [urlQ, setUrlQ] = useState(f.q)
  if (urlQ !== f.q) {
    setUrlQ(f.q)
    setQ(f.q)
  }

  const hasGeo = f.lat != null && f.lng != null
  const isMap = f.view === 'map'
  const query = {
    q: f.q, category: f.category, diet: f.diet, withinHours: f.withinHours, urgency: f.urgency,
    sort: f.sort || (hasGeo ? 'distance' : 'deadline'),
    lat: f.lat, lng: f.lng, radiusKm: hasGeo ? f.radiusKm : null,
    // The map shows everything that matches at once (the API allows at most 50 per page).
    page: isMap ? 0 : f.page, size: isMap ? 50 : 12,
  }
  const results = useQuery({
    queryKey: ['public', 'donations', 'search', query],
    queryFn: () => get<Page<Donation>>('/api/public/donations', query),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })

  const c = pick({
    en: {
      title: 'Find food near you',
      sub: 'Live listings that can still be collected. Verified NGOs and recipients can reserve them; anyone can browse.',
      nearMe: 'Near me',
      clearLocation: 'Clear location',
      anyTime: 'Any time',
      within: 'Within {h} hours',
      urgency: 'Urgency',
      anyUrgency: 'Any urgency',
      list: 'List',
      map: 'Map',
      who: 'Want to reserve food?',
      whoBody: 'Register as an NGO or a recipient organization. Reservations are free.',
      whoAction: 'Register',
      sortMatchHint: 'Best match needs you to be signed in as an NGO or recipient.',
      mapCapped: 'Showing the first 50 listings on the map. Narrow the filters to see others.',
    },
    hi: {
      title: 'अपने पास भोजन खोजें',
      sub: 'जो लिस्टिंग अभी उठाई जा सकती हैं। सत्यापित एनजीओ और प्राप्तकर्ता इन्हें आरक्षित कर सकते हैं; कोई भी देख सकता है।',
      nearMe: 'मेरे पास',
      clearLocation: 'स्थान हटाएँ',
      anyTime: 'कभी भी',
      within: '{h} घंटे के भीतर',
      urgency: 'जल्दी',
      anyUrgency: 'कोई भी',
      list: 'सूची',
      map: 'नक्शा',
      who: 'भोजन आरक्षित करना है?',
      whoBody: 'एनजीओ या प्राप्तकर्ता संस्था के रूप में पंजीकरण करें। आरक्षण मुफ़्त है।',
      whoAction: 'पंजीकरण करें',
      sortMatchHint: 'सबसे अच्छे मिलान के लिए एनजीओ या प्राप्तकर्ता के रूप में साइन इन करें।',
      mapCapped: 'नक्शे पर पहली 50 लिस्टिंग दिख रही हैं। बाक़ी देखने के लिए फ़िल्टर कम करें।',
    },
  })

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    update({ q: q.trim() })
  }
  const nearMe = async () => {
    const p = await geo.locate()
    if (p) update({ lat: p.lat.toFixed(4), lng: p.lng.toFixed(4), sort: f.sort === 'deadline' ? 'deadline' : 'distance' })
  }

  const activeCount = [f.category, f.diet, f.withinHours, f.urgency].filter(Boolean).length
  const center: [number, number] | null = hasGeo ? [Number(f.lat), Number(f.lng)] : null
  const items = useMemo(() => results.data?.items ?? [], [results.data])
  const markers = useMemo<MapMarker[]>(() => items.map((d) => ({
    id: d.id, lat: d.latitude, lng: d.longitude, approximate: d.locationApproximate, tone: urgencyTone(d.urgency), title: d.title,
    popup: (
      <div className="min-w-44 space-y-1">
        <Link to={`/donations/${d.id}`} className="font-semibold text-brand-800">{d.title}</Link>
        <p className="text-xs">{formatNumber(d.availableQuantity, lang, 2)} {tx(`unit.${d.unit}`)} · {d.city}</p>
        <p className="text-xs"><DeadlineText iso={d.collectBy} /></p>
      </div>
    ),
  })), [items, lang, tx])

  const filters = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <SelectInput label={t('form.category')} value={f.category} onChange={(e) => update({ category: e.target.value })}>
        <option value="">{t('common.all')}</option>
        {CATEGORIES.map((v) => <option key={v} value={v}>{tx(`category.${v}`)}</option>)}
      </SelectInput>
      <SelectInput label={t('form.diet')} value={f.diet} onChange={(e) => update({ diet: e.target.value })}>
        <option value="">{t('common.any')}</option>
        {DIETS.map((v) => <option key={v} value={v}>{tx(`diet.${v}`)}</option>)}
      </SelectInput>
      <SelectInput label={t('donation.withinHours')} value={f.withinHours} onChange={(e) => update({ withinHours: e.target.value })}>
        <option value="">{c.anyTime}</option>
        {HOURS.map((h) => <option key={h} value={h}>{c.within.replace('{h}', String(h))}</option>)}
      </SelectInput>
      <SelectInput label={c.urgency} value={f.urgency} onChange={(e) => update({ urgency: e.target.value })}>
        <option value="">{c.anyUrgency}</option>
        <option value="CRITICAL">{t('urgency.CRITICAL')}</option>
        <option value="HIGH">{t('urgency.HIGH')}</option>
        <option value="NORMAL">{t('urgency.NORMAL')}</option>
      </SelectInput>
    </div>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader title={c.title} subtitle={c.sub} />

      {/* Search bar and location */}
      <div className="rounded-card bg-white p-4 shadow-card ring-1 ring-line/70 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <form onSubmit={onSearch} role="search" className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <label htmlFor="food-q" className="sr-only">{t('common.search')}</label>
            <input id="food-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80}
              placeholder={t('donation.searchPlaceholder')} className={`${inputClass} pl-10`} />
          </form>
          <div className="flex flex-wrap items-center gap-2">
            {hasGeo ? (
              <>
                <label htmlFor="food-radius" className="sr-only">{t('donation.radius')}</label>
                <select id="food-radius" value={f.radiusKm} onChange={(e) => update({ radiusKm: e.target.value })} className={`${inputClass} w-auto pr-9`}>
                  {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
                </select>
                <Button variant="ghost" size="sm" onClick={() => update({ lat: null, lng: null, radiusKm: null, sort: f.sort === 'distance' ? null : f.sort })}>
                  <X className="size-4" /> {c.clearLocation}
                </Button>
              </>
            ) : (
              <Button variant="secondary" loading={geo.loading} onClick={nearMe}><LocateFixed className="size-4" /> {c.nearMe}</Button>
            )}
            <Button variant="secondary" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters} aria-controls="food-filters">
              <SlidersHorizontal className="size-4" /> {t('common.filters')}
              {activeCount > 0 && <span className="rounded-full bg-brand-700 px-1.5 text-xs text-white">{activeCount}</span>}
            </Button>
          </div>
        </div>
        {geo.error && <p className="mt-2 text-sm text-red-600">{geo.error}</p>}
        {(showFilters || activeCount > 0) && (
          <div id="food-filters" className="mt-4 border-t border-line pt-4">
            {filters}
            {activeCount > 0 && (
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => update({ category: null, diet: null, withinHours: null, urgency: null })}>
                {t('common.clear')}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Result bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-muted" aria-live="polite">
          {results.isFetching && <Spinner className="size-4" />}
          {results.data && t('donation.results', { count: formatNumber(results.data.totalItems, lang) })}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <span className="whitespace-nowrap text-muted">{t('donation.sort')}</span>
            <select value={query.sort} onChange={(e) => update({ sort: e.target.value })} className={`${inputClass} w-auto py-1.5 pr-9`}
              title={query.sort === 'match' && !isRequester(user?.role) ? c.sortMatchHint : undefined}>
              {SORTS.filter((s) => s !== 'distance' || hasGeo).map((s) => <option key={s} value={s}>{tx(`donation.sort.${s}`)}</option>)}
            </select>
          </label>
          <Segmented label={t('nav.map')} value={f.view} onChange={(v) => update({ view: v === 'list' ? null : v }, true)}
            options={[
              { value: 'list', label: <span className="inline-flex items-center gap-1.5"><LayoutGrid className="size-4" />{c.list}</span> },
              { value: 'map', label: <span className="inline-flex items-center gap-1.5"><MapIcon className="size-4" />{c.map}</span> },
            ]} />
        </div>
      </div>

      <div className="mt-5">
        {results.isPending ? (
          <div className="flex justify-center py-16"><Spinner className="size-7" /></div>
        ) : results.isError ? (
          <ErrorState error={results.error} onRetry={() => results.refetch()} />
        ) : isMap ? (
          <>
            <MapView className="h-[65vh]" markers={markers} center={center} radiusKm={hasGeo ? Number(f.radiusKm) : null} />
            {results.data.totalItems > items.length && <p className="mt-2 text-sm text-muted">{c.mapCapped}</p>}
          </>
        ) : items.length === 0 ? (
          <EmptyState icon={<Search className="size-6" />}>{t('donation.none')}</EmptyState>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((d) => <DonationCard key={d.id} d={d} />)}
            </div>
            <Pagination page={f.page} totalPages={results.data.totalPages} onPage={(p) => { update({ page: p || null }); window.scrollTo(0, 0) }} />
          </>
        )}
      </div>

      {!user && (
        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-card bg-turmeric-100 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold">{c.who}</p>
            <p className="text-sm text-muted">{c.whoBody}</p>
          </div>
          <Link to="/register?role=NGO" className="font-semibold text-tomato-700 hover:underline">{c.whoAction} →</Link>
        </div>
      )}
    </div>
  )
}
