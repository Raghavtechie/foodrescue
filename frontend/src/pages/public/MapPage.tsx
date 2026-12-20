import { useQuery } from '@tanstack/react-query'
import { LocateFixed } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DeadlineText } from '../../components/DonationCard'
import { useGeolocation, type LatLng } from '../../components/LocationPicker'
import { MapView, urgencyTone, type MapMarker } from '../../components/MapView'
import { Button, ErrorState, PageHeader, Spinner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { get } from '../../lib/api'
import { cx, formatNumber } from '../../lib/format'
import type { Donation, Page, PublicNgo } from '../../lib/types'

type Layer = 'food' | 'ngos'

export function MapPage() {
  const { t, tx, pick, lang } = useI18n()
  const geo = useGeolocation()
  const [me, setMe] = useState<LatLng | null>(null)
  const [layers, setLayers] = useState<Layer[]>(['food', 'ngos'])
  const showFood = layers.includes('food')
  const showNgos = layers.includes('ngos')

  // Without a location, show the 50 listings closest to their deadline; with one, the nearest within 50 km.
  const foodQuery = me ? { lat: me.lat, lng: me.lng, radiusKm: 50, sort: 'distance', size: 50 } : { sort: 'deadline', size: 50 }
  const food = useQuery({
    queryKey: ['public', 'donations', 'map', foodQuery],
    queryFn: () => get<Page<Donation>>('/api/public/donations', foodQuery),
    enabled: showFood,
    refetchInterval: 60_000,
  })
  const ngoQuery = me ? { lat: me.lat, lng: me.lng, radiusKm: 50 } : undefined
  const ngos = useQuery({
    queryKey: ['public', 'ngos', ngoQuery ?? null],
    queryFn: () => get<PublicNgo[]>('/api/public/ngos', ngoQuery),
    enabled: showNgos,
    staleTime: 300_000,
  })

  const c = pick({
    en: {
      title: 'Live map',
      sub: 'Food waiting to be collected and the verified NGOs serving each area. Locations are shown approximately to protect privacy.',
      food: 'Food listings',
      ngos: 'Verified NGOs',
      critical: 'Critical (under 2 h)',
      high: 'Urgent (under 6 h)',
      normal: 'Normal',
      vegOnly: 'Vegetarian food only',
      view: 'View listing',
    },
    hi: {
      title: 'लाइव नक्शा',
      sub: 'उठाए जाने की प्रतीक्षा में भोजन और हर इलाक़े में सेवा देने वाले सत्यापित एनजीओ। गोपनीयता के लिए स्थान अनुमानित दिखाए जाते हैं।',
      food: 'भोजन लिस्टिंग',
      ngos: 'सत्यापित एनजीओ',
      critical: 'अति आवश्यक (2 घंटे से कम)',
      high: 'ज़रूरी (6 घंटे से कम)',
      normal: 'सामान्य',
      vegOnly: 'केवल शाकाहारी भोजन',
      view: 'लिस्टिंग देखें',
    },
  })

  const markers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = []
    if (showFood) {
      for (const d of food.data?.items ?? []) {
        out.push({
          id: `d-${d.id}`, lat: d.latitude, lng: d.longitude, approximate: d.locationApproximate, tone: urgencyTone(d.urgency), title: d.title,
          popup: (
            <div className="min-w-44 space-y-1">
              <p className="font-semibold">{d.title}</p>
              <p className="text-xs">{formatNumber(d.availableQuantity, lang, 2)} {tx(`unit.${d.unit}`)} · {d.city}</p>
              <p className="text-xs"><DeadlineText iso={d.collectBy} /></p>
              <Link to={`/donations/${d.id}`} className="text-xs font-semibold text-brand-700">{c.view} →</Link>
            </div>
          ),
        })
      }
    }
    if (showNgos) {
      for (const n of ngos.data ?? []) {
        out.push({
          id: `n-${n.id}`, lat: n.latitude, lng: n.longitude, tone: 'blue', title: n.name,
          popup: (
            <div className="min-w-44 space-y-1">
              <p className="font-semibold">{n.name}</p>
              {n.city && <p className="text-xs">{n.city}</p>}
              {n.vegOnly && <p className="text-xs">{c.vegOnly}</p>}
              {n.description && <p className="line-clamp-3 text-xs">{n.description}</p>}
            </div>
          ),
        })
      }
    }
    return out
  }, [showFood, showNgos, food.data, ngos.data, lang, tx, c.view, c.vegOnly])

  const toggle = (l: Layer) => setLayers((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]))
  const loading = (showFood && food.isFetching) || (showNgos && ngos.isFetching)
  const error = (showFood && food.error) || (showNgos && ngos.error)
  const legend = [
    { color: 'bg-red-600', label: c.critical },
    { color: 'bg-amber-600', label: c.high },
    { color: 'bg-brand-600', label: c.normal },
    { color: 'bg-sky-600', label: c.ngos },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader title={c.title} subtitle={c.sub}
        actions={<Button variant="secondary" loading={geo.loading} onClick={async () => { const p = await geo.locate(); if (p) setMe(p) }}>
          <LocateFixed className="size-4" /> {t('common.useMyLocation')}
        </Button>} />
      {geo.error && <p className="-mt-3 mb-4 text-sm text-red-600">{geo.error}</p>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['food', 'ngos'] as const).map((l) => (
          <button key={l} type="button" aria-pressed={layers.includes(l)} onClick={() => toggle(l)}
            className={cx('rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors',
              layers.includes(l) ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white ring-line hover:bg-brand-50')}>
            {l === 'food' ? c.food : c.ngos}
            {l === 'food' && food.data && ` (${food.data.items.length})`}
            {l === 'ngos' && ngos.data && ` (${ngos.data.length})`}
          </button>
        ))}
        {loading && <Spinner className="size-4" />}
      </div>

      {error && <div className="mb-4"><ErrorState error={error} onRetry={() => { food.refetch(); ngos.refetch() }} /></div>}

      <MapView className="h-[70vh]" markers={markers} center={me ? [me.lat, me.lng] : null} radiusKm={me ? 50 : null} />

      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted" aria-label="Legend">
        {legend.map((l) => <li key={l.label} className="flex items-center gap-2"><span className={cx('size-3 rounded-full', l.color)} aria-hidden />{l.label}</li>)}
      </ul>
    </div>
  )
}
