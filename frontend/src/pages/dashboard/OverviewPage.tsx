import { useQuery } from '@tanstack/react-query'
import { Download, HandHeart, MapPinned, Plus, Search, Soup, Star, Truck } from 'lucide-react'
import { ColumnChart, HBarChart, type BarDatum } from '../../components/Charts'
import type { ReactNode } from 'react'
import { Alert, ButtonLink, Card, ErrorState, PageHeader, PageSpinner, Spinner, Stat } from '../../components/ui'
import { useI18n } from '../../i18n'
import { get } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { isActiveListing, useMyDashboard, useVolunteerProfile } from '../../lib/dashboard'
import { formatDate, formatNumber } from '../../lib/format'
import { isDonor, isRequester, type Donation, type Forecast, type Mission, type Page, type Reservation } from '../../lib/types'
import { ListingRow, MissionRow, ReservationRow, RowList } from './rows'

function ActiveNow() {
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const role = user!.role
  const c = pick({
    en: { noListings: 'You have no active listings.', noRes: 'No active reservations.', noMissions: 'No active missions.' },
    hi: { noListings: 'आपकी कोई सक्रिय लिस्टिंग नहीं है।', noRes: 'कोई सक्रिय आरक्षण नहीं।', noMissions: 'कोई सक्रिय मिशन नहीं।' },
  })
  const listings = useQuery({
    queryKey: ['donations', 'mine', 0], enabled: isDonor(role),
    queryFn: () => get<Page<Donation>>('/api/donations/mine', { page: 0, size: 20 }),
  })
  const reservations = useQuery({
    queryKey: ['reservations', 'mine', true, 0], enabled: isRequester(role),
    queryFn: () => get<Page<Reservation>>('/api/reservations/mine', { active: true, page: 0, size: 5 }),
  })
  const missions = useQuery({
    queryKey: ['missions', 'mine', true, 0], enabled: role === 'VOLUNTEER' || isRequester(role),
    queryFn: () => get<Page<Mission>>('/api/missions/mine', { active: true, page: 0, size: 5 }),
  })

  const block = (title: string, q: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }, empty: string, body: ReactNode, count: number, more: string) => (
    <Card className="p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {count > 0 && <ButtonLink to={more} variant="ghost" size="sm">{t('common.viewAll')}</ButtonLink>}
      </div>
      {q.isPending ? <div className="py-6 text-center"><Spinner className="inline" /></div>
        : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
          : count === 0 ? <p className="py-4 text-sm text-muted">{empty}</p> : body}
    </Card>
  )

  const active = (listings.data?.items ?? []).filter(isActiveListing).slice(0, 5)
  return (
    <div className="grid content-start gap-6">
      {isDonor(role) && block(t('app.myListings'), listings, c.noListings,
        <RowList>{active.map((d) => <ListingRow key={d.id} d={d} />)}</RowList>, active.length, '/dashboard/donations')}
      {isRequester(role) && block(t('app.reservations'), reservations, c.noRes,
        <RowList>{reservations.data?.items.map((r) => <ReservationRow key={r.id} r={r} />)}</RowList>, reservations.data?.items.length ?? 0, '/dashboard/reservations')}
      {(role === 'VOLUNTEER' || isRequester(role)) && block(t('app.missions'), missions, c.noMissions,
        <RowList>{missions.data?.items.map((m) => <MissionRow key={m.id} m={m} />)}</RowList>, missions.data?.items.length ?? 0, '/dashboard/missions')}
    </div>
  )
}

function ForecastCard() {
  const { t, pick, lang } = useI18n()
  const q = useQuery({ queryKey: ['dashboard', 'forecast'], queryFn: () => get<Forecast>('/api/analytics/forecast'), staleTime: 300_000 })
  const c = pick({
    en: { day: 'Day', kg: 'Expected kg', chart: 'Chart', table: 'Table', confidence: 'Confidence: {c}. Based on {n} days of history.' },
    hi: { day: 'दिन', kg: 'अनुमानित किलो', chart: 'चार्ट', table: 'तालिका', confidence: 'भरोसा: {c}। {n} दिनों के इतिहास पर आधारित।' },
  })
  if (q.isPending) return null
  if (q.isError) return null
  const f = q.data
  const data: BarDatum[] = f.nextSevenDays.map((d) => ({
    key: d.date, label: formatDate(d.date, lang).replace(/,? \d{4}$/, ''), value: d.expectedKg,
    display: `${formatNumber(d.expectedKg, lang, 1)} kg`, detail: `${formatNumber(d.expectedMeals, lang)} ${t('impact.meals')}`,
  }))
  return (
    <Card className="p-6">
      {f.available ? (
        <>
          <ColumnChart title={t('dash.forecast')} data={data} labelHead={c.day} valueHead={c.kg} chartLabel={c.chart} tableLabel={c.table} labelEvery={1} />
          <p className="mt-3 text-xs text-muted">{c.confidence.replace('{c}', f.confidence ?? '–').replace('{n}', String(f.daysOfHistory))}</p>
        </>
      ) : (
        <>
          <h2 className="font-semibold">{t('dash.forecast')}</h2>
          <p className="mt-2 text-sm text-muted">{f.message ?? t('dash.forecastUnavailable')}</p>
        </>
      )}
    </Card>
  )
}

export function OverviewPage() {
  const { t, tx, pick, lang } = useI18n()
  const { user } = useAuth()
  const role = user!.role
  const dash = useMyDashboard()
  const vol = useVolunteerProfile(role === 'VOLUNTEER')
  const c = pick({
    en: { week: 'Week starting', meals: 'Meals', category: 'Category', kg: 'kg', chart: 'Chart', table: 'Table', empty: 'No deliveries yet. Your impact will show here.',
      reviews: '{n} ratings', verifyLink: 'Go to volunteer profile' },
    hi: { week: 'हफ़्ते की शुरुआत', meals: 'भोजन', category: 'श्रेणी', kg: 'किलो', chart: 'चार्ट', table: 'तालिका', empty: 'अभी कोई डिलीवरी नहीं। आपका प्रभाव यहाँ दिखेगा।',
      reviews: '{n} रेटिंग', verifyLink: 'स्वयंसेवक प्रोफ़ाइल पर जाएँ' },
  })

  const actions = isDonor(role)
    ? <ButtonLink to="/dashboard/donations/new"><Plus className="size-4" />{t('app.newListing')}</ButtonLink>
    : isRequester(role)
      ? <ButtonLink to="/donations"><Search className="size-4" />{t('nav.findFood')}</ButtonLink>
      : role === 'VOLUNTEER'
        ? <ButtonLink to="/dashboard/opportunities"><MapPinned className="size-4" />{t('app.opportunities')}</ButtonLink>
        : null

  const n = (v: number, f = 0) => formatNumber(v, lang, f)
  return (
    <>
      <PageHeader title={t('dash.hello', { name: user!.fullName.split(' ')[0] })} subtitle={tx(`roleDesc.${role}`)} actions={actions} />

      {role === 'VOLUNTEER' && vol.data && vol.data.verificationStatus !== 'VERIFIED' && (
        <Alert tone="info" className="mb-6" title={tx(`status.${vol.data.verificationStatus}`)}
          action={<ButtonLink to="/dashboard/volunteer" variant="secondary" size="sm">{c.verifyLink}</ButtonLink>}>
          {t('dash.volunteerVerifyPrompt')}
        </Alert>
      )}

      {dash.isPending ? <PageSpinner /> : dash.isError ? <ErrorState error={dash.error} onRetry={() => dash.refetch()} /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat tone="brand" icon={<Soup className="size-4" />} label={t('dash.mealsSaved')} value={n(dash.data.impact.allTime.meals)}
              hint={`${t('dash.last30')}: ${n(dash.data.impact.last30Days.meals)}`} />
            <Stat icon={<Truck className="size-4" />} label={t('dash.kgSaved')} value={n(dash.data.impact.allTime.kg, 1)}
              hint={`${t('dash.last30')}: ${n(dash.data.impact.last30Days.kg, 1)}`} />
            <Stat icon={<HandHeart className="size-4" />} label={t('dash.deliveries')} value={n(dash.data.impact.allTime.deliveries)} />
            <Stat icon={<Star className="size-4" />} label={t('dash.rating')}
              value={dash.data.rating?.average != null ? `${n(dash.data.rating.average, 1)} / 5` : '–'}
              hint={dash.data.rating?.count ? c.reviews.replace('{n}', n(dash.data.rating.count)) : t('dash.noRating')} />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
            <ActiveNow />
            <div className="grid content-start gap-6">
              {isRequester(role) && <ForecastCard />}
              <Card className="p-6">
                <ColumnChart title={t('dash.weekly')} labelHead={c.week} valueHead={c.meals} chartLabel={c.chart} tableLabel={c.table} empty={c.empty}
                  data={dash.data.impact.weekly.map((w) => ({
                    key: w.weekStart, label: formatDate(w.weekStart, lang).replace(/,? \d{4}$/, ''), value: w.meals, display: n(w.meals),
                    detail: `${n(w.kg, 1)} ${c.kg}`,
                  }))} />
              </Card>
              <Card className="p-6">
                <HBarChart title={t('dash.byCategory')} labelHead={c.category} valueHead={c.kg} chartLabel={c.chart} tableLabel={c.table} empty={c.empty}
                  data={[...dash.data.impact.byCategory].sort((a, b) => b.kg - a.kg).map((r) => ({
                    key: r.category, label: tx(`category.${r.category}`), value: r.kg, display: `${n(r.kg, 1)} ${c.kg}`,
                    detail: `${n(r.meals)} ${t('impact.meals')}`,
                  }))} />
              </Card>
              {dash.data.impact.allTime.deliveries > 0 ? (
                <a href="/api/analytics/me/impact.csv" download className="inline-flex items-center gap-2 self-start text-sm font-semibold text-brand-800 hover:underline">
                  <Download className="size-4" />{t('dash.exportCsv')}
                </a>
              ) : null}
            </div>
          </div>
        </>
      )}
    </>
  )
}
