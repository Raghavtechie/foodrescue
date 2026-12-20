import { BadgeCheck, Clock, Home, MapPin, Salad, Sparkles, UtensilsCrossed } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { cx, formatKm, formatNumber, timeLeft } from '../lib/format'
import type { Donation } from '../lib/types'
import { Badge, StatusBadge, UrgencyBadge } from './ui'

export function DeadlineText({ iso, className }: { iso: string; className?: string }) {
  const { t } = useI18n()
  const left = timeLeft(iso)
  if (!left) return <span className={cx('text-muted', className)}>{t('donation.closed')}</span>
  const time = left.hours > 0 ? `${left.hours} ${t('common.hours')} ${left.minutes} ${t('common.min')}` : `${left.minutes} ${t('common.min')}`
  return (
    <span className={cx(left.hours < 2 ? 'font-semibold text-red-700' : left.hours < 6 ? 'font-semibold text-amber-700' : 'text-ink', className)}>
      {t('donation.leftIn', { time })}
    </span>
  )
}

export function DietDot({ diet }: { diet: string }) {
  // The familiar Indian food mark: green square for vegetarian, brown for non-vegetarian.
  const nonVeg = diet === 'NON_VEG'
  return (
    <span className={cx('inline-flex size-4 items-center justify-center rounded-[3px] border-2', nonVeg ? 'border-amber-800' : 'border-green-700')} aria-hidden>
      <span className={cx('size-1.5 rounded-full', nonVeg ? 'bg-amber-800' : 'bg-green-700')} />
    </span>
  )
}

export function DonationCard({ d, to, showStatus }: { d: Donation; to?: string; showStatus?: boolean }) {
  const { t, tx, lang } = useI18n()
  const img = d.imageUrls[0]
  const pct = d.quantity > 0 ? Math.max(0, Math.min(100, (d.availableQuantity / d.quantity) * 100)) : 0
  return (
    <Link to={to ?? `/donations/${d.id}`}
      className="group flex flex-col overflow-hidden rounded-card bg-white shadow-card ring-1 ring-line/70 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="relative aspect-[16/9] bg-gradient-to-br from-brand-50 to-brand-100">
        {img ? (
          <img src={img} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-brand-300">
            {d.category === 'PREPARED_MEALS' ? <UtensilsCrossed className="size-10" /> : <Salad className="size-10" />}
          </div>
        )}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <UrgencyBadge urgency={d.urgency} />
          {showStatus && <StatusBadge status={d.status} />}
        </div>
        {d.match?.eligible && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-xs font-bold text-brand-800 shadow-sm">
            <Sparkles className="size-3.5" /> {d.match.score}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2 text-xs font-medium text-muted">
          <DietDot diet={d.diet} />
          <span>{tx(`category.${d.category}`)}</span>
          <span aria-hidden>·</span>
          <span>{tx(`diet.${d.diet}`)}</span>
        </div>
        <h3 className="mt-1.5 line-clamp-2 font-semibold text-ink group-hover:text-brand-800">{d.title}</h3>
        <div className="mt-3">
          <div className="flex justify-between text-sm">
            <span className="font-semibold tabular-nums">
              {formatNumber(d.availableQuantity, lang, 2)} <span className="font-normal text-muted">/ {formatNumber(d.quantity, lang, 2)} {tx(`unit.${d.unit}`)}</span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-50" aria-hidden>
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="mt-auto space-y-1.5 pt-4 text-sm">
          <p className="flex items-center gap-2"><Clock className="size-4 text-muted" aria-hidden /><DeadlineText iso={d.collectBy} /></p>
          <p className="flex items-center gap-2 text-muted">
            <MapPin className="size-4" aria-hidden />
            <span className="truncate">{d.city}{d.distanceKm != null ? ` · ${formatKm(d.distanceKm)}` : ''}</span>
          </p>
          <p className="flex items-center gap-2 text-muted">
            {d.household ? <Home className="size-4" aria-hidden /> : <BadgeCheck className={cx('size-4', d.donorVerified && 'text-brand-600')} aria-hidden />}
            <span className="truncate">{d.donorName}</span>
            {d.donorVerified && <Badge tone="green" className="ml-auto">{t('common.verified')}</Badge>}
          </p>
        </div>
      </div>
    </Link>
  )
}
