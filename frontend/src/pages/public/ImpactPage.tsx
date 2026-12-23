import { BarChart3, Bike, Building2, HandHeart, Soup, Truck, Users } from 'lucide-react'
import { ColumnChart, HBarChart, type BarDatum } from '../../components/Charts'
import { PageHero, Section } from '../../components/Content'
import { Card, ErrorState, PageSpinner, Stat } from '../../components/ui'
import { useI18n } from '../../i18n'
import { formatDate, formatDateTime, formatNumber } from '../../lib/format'
import { usePublicImpact } from '../../lib/publicQueries'

export function ImpactPage() {
  const { t, tx, pick, lang } = useI18n()
  const q = usePublicImpact()
  const c = pick({
    en: {
      allTime: 'Since we started', last30: 'In the last 30 days', byCat: 'Food rescued by category (kg)', weekly: 'Meals rescued per week (last 12 weeks)',
      category: 'Category', week: 'Week starting', kg: 'kg', meals: 'Meals', chart: 'Chart', table: 'Table',
      empty: 'No deliveries recorded yet.', method: 'How we count', updated: 'Updated {time}',
      deliveries: '{n} deliveries',
    },
    hi: {
      allTime: 'शुरुआत से अब तक', last30: 'पिछले 30 दिनों में', byCat: 'श्रेणी के अनुसार बचाया भोजन (किलो)', weekly: 'हर हफ़्ते बचाए गए भोजन (पिछले 12 हफ़्ते)',
      category: 'श्रेणी', week: 'हफ़्ते की शुरुआत', kg: 'किलो', meals: 'भोजन', chart: 'चार्ट', table: 'तालिका',
      empty: 'अभी तक कोई डिलीवरी दर्ज नहीं।', method: 'हम कैसे गिनते हैं', updated: '{time} को अद्यतन',
      deliveries: '{n} डिलीवरी',
    },
  })

  if (q.isPending) return <PageSpinner />
  if (q.isError) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>
  const { impact, verifiedNgos, activeVolunteers30Days, methodology, generatedAt } = q.data
  const n = (v: number, f = 0) => formatNumber(v, lang, f)

  const categories: BarDatum[] = [...impact.byCategory].sort((a, b) => b.kg - a.kg).map((r) => ({
    key: r.category, label: tx(`category.${r.category}`), value: r.kg, display: `${n(r.kg, 1)} ${c.kg}`,
    detail: `${n(r.meals)} ${t('impact.meals')} · ${c.deliveries.replace('{n}', n(r.deliveries))}`,
  }))
  const weeks: BarDatum[] = impact.weekly.map((w) => ({
    key: w.weekStart, label: formatDate(w.weekStart, lang).replace(/,? \d{4}$/, ''), value: w.meals, display: n(w.meals),
    detail: `${n(w.kg, 1)} ${c.kg} · ${c.deliveries.replace('{n}', n(w.deliveries))}`,
  }))

  return (
    <>
      <PageHero icon={BarChart3} tone="plum" title={t('impact.title')} lead={t('impact.sub')} />
      <Section title={c.allTime}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat tone="tomato" icon={<Soup className="size-4" />} label={t('impact.meals')} value={n(impact.allTime.meals)} />
          <Stat tone="turmeric" icon={<Truck className="size-4" />} label={t('impact.kg')} value={n(impact.allTime.kg)} />
          <Stat tone="leaf" icon={<HandHeart className="size-4" />} label={t('impact.deliveries')} value={n(impact.allTime.deliveries)} />
          <Stat tone="sky" icon={<Users className="size-4" />} label={t('impact.donors')} value={n(impact.allTime.donors)} />
        </div>
      </Section>
      <Section muted title={c.last30}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={<Soup className="size-4" />} label={t('impact.meals')} value={n(impact.last30Days.meals)} />
          <Stat icon={<Truck className="size-4" />} label={t('impact.kg')} value={n(impact.last30Days.kg)} />
          <Stat icon={<Building2 className="size-4" />} label={t('impact.ngos')} value={n(verifiedNgos)} />
          <Stat icon={<Bike className="size-4" />} label={t('impact.volunteers')} value={n(activeVolunteers30Days)} />
        </div>
      </Section>
      <Section>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <ColumnChart title={c.weekly} data={weeks} labelHead={c.week} valueHead={c.meals} chartLabel={c.chart} tableLabel={c.table} empty={c.empty} />
          </Card>
          <Card className="p-6">
            <HBarChart title={c.byCat} data={categories} labelHead={c.category} valueHead={c.kg} chartLabel={c.chart} tableLabel={c.table} empty={c.empty} />
          </Card>
        </div>
      </Section>
      <Section muted title={c.method}>
        <p className="max-w-3xl whitespace-pre-line text-pretty text-muted">{methodology}</p>
        <p className="mt-4 text-xs text-muted">{c.updated.replace('{time}', formatDateTime(generatedAt, lang))}</p>
      </Section>
    </>
  )
}
