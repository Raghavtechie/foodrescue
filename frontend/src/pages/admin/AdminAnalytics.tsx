import { useQuery } from '@tanstack/react-query'
import { Download, Leaf, Scale, Truck, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ColumnChart, HBarChart, type BarDatum } from '../../components/Charts'
import { Badge, Card, ErrorState, PageHeader, PageSpinner, SelectInput, Stat, StatusBadge, TextInput } from '../../components/ui'
import { useI18n } from '../../i18n'
import { get } from '../../lib/api'
import { cx, formatDate, formatNumber, formatPercent } from '../../lib/format'
import type { AdminOverview, Forecast, OrganizationAdmin, OrganizationPerformance, Page } from '../../lib/types'
import { Table, td } from './AdminPages'

function countsToBars(rec: Record<string, number>, label: (k: string) => string, lang: string): BarDatum[] {
  return Object.entries(rec)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ key: k, label: label(k), value: v, display: formatNumber(v, lang) }))
}

function OrgForecast() {
  const { pick, lang } = useI18n()
  const [ngoId, setNgoId] = useState('')
  const ngos = useQuery({
    queryKey: ['admin', 'organizations', 'NGO', 'VERIFIED', 'forecast-picker'],
    queryFn: () => get<Page<OrganizationAdmin>>('/api/admin/organizations', { type: 'NGO', status: 'VERIFIED', page: 0, size: 100 }),
    staleTime: 300_000,
  })
  const owner = ngos.data?.items.find((x) => x.organization.id === ngoId)?.ownerId ?? ''
  const f = useQuery({
    queryKey: ['admin', 'forecast', owner],
    queryFn: () => get<Forecast>('/api/admin/analytics/forecast', { requesterId: owner }),
    staleTime: 300_000,
  })
  const c = pick({
    en: { title: 'Food forecast, next 7 days', pick: 'NGO', choose: 'Whole platform', day: 'Day', kg: 'Expected kg', chart: 'Chart', table: 'Table',
      confidence: 'Confidence: {c}. Based on {n} days of history.', none: 'No forecast yet.' },
    hi: { title: 'भोजन पूर्वानुमान, अगले 7 दिन', pick: 'NGO', choose: 'पूरा प्लेटफ़ॉर्म', day: 'दिन', kg: 'अनुमानित किलो', chart: 'चार्ट', table: 'तालिका',
      confidence: 'भरोसा: {c}। {n} दिनों के इतिहास पर आधारित।', none: 'अभी कोई पूर्वानुमान नहीं।' },
  })
  return (
    <Card className="p-6">
      <h2 className="mb-3 font-semibold">{c.title}</h2>
      <SelectInput label={c.pick} wrapClass="mb-4 max-w-sm" value={ngoId} onChange={(e) => setNgoId(e.target.value)}>
        <option value="">{c.choose}</option>
        {ngos.data?.items.map((x) => <option key={x.organization.id} value={x.organization.id}>{x.organization.name}</option>)}
      </SelectInput>
      {f.isPending ? <PageSpinner /> : f.isError ? <ErrorState error={f.error} onRetry={() => f.refetch()} /> : f.data.available ? (
        <>
          <ColumnChart title={c.title} labelHead={c.day} valueHead={c.kg} chartLabel={c.chart} tableLabel={c.table} labelEvery={1}
            data={f.data.nextSevenDays.map((d) => ({ key: d.date, label: formatDate(d.date, lang).replace(/,? \d{4}$/, ''), value: d.expectedKg, display: formatNumber(d.expectedKg, lang, 1) }))} />
          <p className="mt-3 text-xs text-muted">{c.confidence.replace('{c}', f.data.confidence ?? '–').replace('{n}', String(f.data.daysOfHistory))}</p>
        </>
      ) : <p className="text-sm text-muted">{f.data.message ?? c.none}</p>}
    </Card>
  )
}

export function AdminAnalyticsPage() {
  const { t, tx, pick, lang } = useI18n()
  const [days, setDays] = useState(90)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10))
  const [to, setTo] = useState(today)
  const o = useQuery({ queryKey: ['admin', 'overview'], queryFn: () => get<AdminOverview>('/api/admin/analytics/overview'), staleTime: 120_000 })
  const perf = useQuery({
    queryKey: ['admin', 'org-performance', days],
    queryFn: () => get<OrganizationPerformance[]>('/api/admin/analytics/organizations', { days }),
    staleTime: 120_000,
  })
  const c = pick({
    en: { meals: 'Meals rescued', kg: 'Kilograms rescued', deliveries: 'Deliveries', people: 'Donors / recipients', allTime: 'All time', last30: 'Last 30 days: {n}',
      weekly: 'Meals per week', week: 'Week', mealsHead: 'Meals', users: 'Accounts by role', donations: 'Listings by status', missions: 'Missions by status',
      role: 'Role', status: 'Status', count: 'Count', chart: 'Chart', table: 'Table', perf: 'Organization performance', window: 'Period',
      days: '{n} days', org: 'Organization', res: 'Reservations', expired: 'Holds expired', recv: 'Received (kg)', donated: 'Donated (kg)', rating: 'Rating',
      reports: 'Download reports (CSV)', impactCsv: 'Impact report', orgCsv: 'Organization report', from: 'From', to: 'To', noPerf: 'No organization activity in this period.',
      kgUnit: 'kg', category: 'Category' },
    hi: { meals: 'बचाए गए भोजन', kg: 'बचाया गया किलो', deliveries: 'डिलीवरी', people: 'दाता / प्राप्तकर्ता', allTime: 'अब तक', last30: 'पिछले 30 दिन: {n}',
      weekly: 'प्रति सप्ताह भोजन', week: 'सप्ताह', mealsHead: 'भोजन', users: 'भूमिका के अनुसार खाते', donations: 'स्थिति के अनुसार लिस्टिंग', missions: 'स्थिति के अनुसार मिशन',
      role: 'भूमिका', status: 'स्थिति', count: 'संख्या', chart: 'चार्ट', table: 'तालिका', perf: 'संगठन प्रदर्शन', window: 'अवधि',
      days: '{n} दिन', org: 'संगठन', res: 'आरक्षण', expired: 'समाप्त होल्ड', recv: 'प्राप्त (kg)', donated: 'दान (kg)', rating: 'रेटिंग',
      reports: 'रिपोर्ट डाउनलोड करें (CSV)', impactCsv: 'प्रभाव रिपोर्ट', orgCsv: 'संगठन रिपोर्ट', from: 'से', to: 'तक', noPerf: 'इस अवधि में कोई संगठन गतिविधि नहीं।',
      kgUnit: 'kg', category: 'श्रेणी' },
  })
  if (o.isPending) return <PageSpinner />
  if (o.isError) return <ErrorState error={o.error} onRetry={() => o.refetch()} />
  const a = o.data.impact.allTime
  const m30 = o.data.impact.last30Days
  const n = (v: number, d = 0) => formatNumber(v, lang, d)
  return (
    <>
      <PageHeader title={t('app.adminAnalytics')} subtitle={o.data.methodology} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat tone="brand" icon={<Leaf className="size-4" />} label={c.meals} value={n(a.meals)} hint={c.last30.replace('{n}', n(m30.meals))} />
        <Stat icon={<Scale className="size-4" />} label={c.kg} value={n(a.kg, 1)} hint={c.last30.replace('{n}', n(m30.kg, 1))} />
        <Stat icon={<Truck className="size-4" />} label={c.deliveries} value={n(a.deliveries)} hint={c.last30.replace('{n}', n(m30.deliveries))} />
        <Stat icon={<Users className="size-4" />} label={c.people} value={`${n(a.donors)} / ${n(a.recipients)}`} hint={c.allTime} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <ColumnChart title={c.weekly} labelHead={c.week} valueHead={c.mealsHead} chartLabel={c.chart} tableLabel={c.table}
            data={o.data.impact.weekly.map((w) => ({
              key: w.weekStart, label: formatDate(w.weekStart, lang).replace(/,? \d{4}$/, ''), value: w.meals, display: n(w.meals), detail: `${n(w.kg, 1)} ${c.kgUnit}`,
            }))} />
        </Card>
        <Card className="p-6">
          <HBarChart title={t('dash.byCategory')} labelHead={c.category} valueHead={c.kg} chartLabel={c.chart} tableLabel={c.table}
            data={o.data.impact.byCategory.map((r) => ({ key: r.category, label: tx(`category.${r.category}`), value: r.kg, display: `${n(r.kg, 1)} ${c.kgUnit}` }))} />
        </Card>
        <Card className="p-6">
          <HBarChart title={c.users} labelHead={c.role} valueHead={c.count} chartLabel={c.chart} tableLabel={c.table}
            data={countsToBars(o.data.usersByRole, (k) => tx(`role.${k}`), lang)} />
        </Card>
        <Card className="p-6">
          <HBarChart title={c.donations} labelHead={c.status} valueHead={c.count} chartLabel={c.chart} tableLabel={c.table}
            data={countsToBars(o.data.donationsByStatus, (k) => tx(`status.${k}`), lang)} />
        </Card>
        <Card className="p-6 xl:col-span-2">
          <HBarChart title={c.missions} labelHead={c.status} valueHead={c.count} chartLabel={c.chart} tableLabel={c.table}
            data={countsToBars(o.data.missionsByStatus, (k) => tx(`status.${k}`), lang)} />
        </Card>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold">{c.perf}</h2>
          <SelectInput label={c.window} wrapClass="w-36" value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
            {[30, 90, 180, 365].map((d) => <option key={d} value={d}>{c.days.replace('{n}', String(d))}</option>)}
          </SelectInput>
        </div>
        {perf.isPending ? <PageSpinner /> : perf.isError ? <ErrorState error={perf.error} onRetry={() => perf.refetch()} /> : perf.data.length === 0 ? (
          <p className="text-sm text-muted">{c.noPerf}</p>
        ) : (
          <Table head={[c.org, c.res, c.expired, c.recv, c.donated, c.rating]}>
            {perf.data.map((p) => (
              <tr key={p.organizationId}>
                <td className={td}>
                  <span className="font-medium">{p.name}</span> <StatusBadge status={p.verificationStatus} />
                  <span className="block text-xs text-muted">{p.type}{p.city ? ` · ${p.city}` : ''}</span>
                </td>
                <td className={cx(td, 'tabular-nums')}>{n(p.reservations)}</td>
                <td className={cx(td, 'tabular-nums')}>
                  {n(p.reservationsExpired)}
                  {p.holdExpiryRate != null && <Badge tone={p.holdExpiryRate > 0.3 ? 'red' : 'gray'} className="ml-2">{formatPercent(p.holdExpiryRate, lang)}</Badge>}
                </td>
                <td className={cx(td, 'tabular-nums')}>{n(p.kgReceived, 1)}</td>
                <td className={cx(td, 'tabular-nums')}>{n(p.kgDonated, 1)}</td>
                <td className={cx(td, 'tabular-nums')}>{p.averageRating != null ? `${n(p.averageRating, 1)} ★ (${p.ratingCount})` : '–'}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <OrgForecast />
        <Card className="p-6">
          <h2 className="mb-3 font-semibold">{c.reports}</h2>
          <div className="flex flex-wrap items-end gap-3">
            <TextInput type="date" label={c.from} wrapClass="w-40" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            <TextInput type="date" label={c.to} wrapClass="w-40" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} />
            <a className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
              href={`/api/admin/reports/impact.csv?from=${from}&to=${to}`} download><Download className="size-4" />{c.impactCsv}</a>
          </div>
          <a className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline"
            href={`/api/admin/reports/organizations.csv?days=${days}`} download><Download className="size-4" />{c.orgCsv} ({c.days.replace('{n}', String(days))})</a>
        </Card>
      </div>
      <p className="mt-6 text-sm"><Link to="/admin/audit" className="text-muted hover:underline">{t('app.adminAudit')}</Link></p>
    </>
  )
}
