import { BadgeCheck, Home, MapPin, Milk, Sparkles, UtensilsCrossed } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { illustrationFor } from '../lib/foodPhotos'
import { cx, formatKm, formatNumber, formatTime, timeLeft } from '../lib/format'
import type { Donation } from '../lib/types'
import { StatusBadge, UrgencyBadge } from './ui'

export function DeadlineText({ iso, className }: { iso: string; className?: string }) {
  const { t } = useI18n()
  const left = timeLeft(iso)
  if (!left) return <span className={cx('text-muted', className)}>{t('donation.closed')}</span>
  const time = left.hours > 0 ? `${left.hours} ${t('common.hours')} ${left.minutes} ${t('common.min')}` : `${left.minutes} ${t('common.min')}`
  return (
    <span className={cx(left.hours < 2 ? 'font-semibold text-tomato-700' : left.hours < 6 ? 'font-semibold text-amber-800' : 'text-ink', className)}>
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

/** The donor's own photo, or a clearly labelled illustration of the kind of food. Fills its parent. */
export function FoodImage({ d, className }: { d: Donation; className?: string }) {
  const { t } = useI18n()
  const own = d.imageUrls[0]
  const src = own ?? illustrationFor(d)
  if (!src) {
    const Icon = d.category === 'DAIRY' ? Milk : UtensilsCrossed
    return <div className="flex size-full items-center justify-center bg-plum-800 text-turmeric-300"><Icon className="size-16" strokeWidth={1.4} aria-hidden /></div>
  }
  return (
    <>
      <img src={src} alt="" loading="lazy" className={cx('size-full object-cover', className)} />
      {!own && <span className="absolute right-2 bottom-2 rounded-md bg-plum-950/80 px-2 py-0.5 text-xs text-white">{t('donation.illustration')}</span>}
    </>
  )
}

export function DonationCard({ d, to, showStatus }: { d: Donation; to?: string; showStatus?: boolean }) {
  const { t, tx, lang } = useI18n()
  const pct = d.quantity > 0 ? Math.max(0, Math.min(100, (d.availableQuantity / d.quantity) * 100)) : 0
  return (
    <Link to={to ?? `/donations/${d.id}`}
      className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-card transition-shadow hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden">
        <FoodImage d={d} className="transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <UrgencyBadge urgency={d.urgency} />
          {showStatus && <StatusBadge status={d.status} />}
        </div>
        {d.match?.eligible && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-sm font-bold text-brand-800">
            <Sparkles className="size-3.5" /> {d.match.score}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-muted">
          <DietDot diet={d.diet} />
          <span>{tx(`category.${d.category}`)}</span>
          <span aria-hidden>·</span>
          <span>{tx(`diet.${d.diet}`)}</span>
        </div>
        <h3 className="mt-0.5 line-clamp-2 text-2xl leading-tight font-bold">{d.title}</h3>
        <p className="text-lg tabular-nums">
          <strong>{formatNumber(d.availableQuantity, lang, 2)}</strong>
          {pct < 100 && <span className="text-muted"> / {formatNumber(d.quantity, lang, 2)}</span>} {tx(`unit.${d.unit}`)}
        </p>
        {pct < 100 && (
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
          </div>
        )}
        <div className="mt-auto space-y-1 pt-3 text-sm">
          <p className="flex items-center gap-2 text-muted">
            <MapPin className="size-4" aria-hidden />
            <span className="truncate">{d.city}{d.distanceKm != null ? ` · ${formatKm(d.distanceKm)}` : ''}</span>
          </p>
          <p className="flex items-center gap-2 text-muted">
            {d.household ? <Home className="size-4" aria-hidden /> : <BadgeCheck className={cx('size-4', d.donorVerified && 'text-brand-600')} aria-hidden />}
            <span className="truncate">{d.donorName}</span>
            {d.donorVerified && <span className="sr-only">{t('common.verified')}</span>}
          </p>
        </div>
      </div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 bg-turmeric-100 px-4 py-2.5">
        <span className="font-semibold">{t('donation.collectByTime', { time: formatTime(d.collectBy, lang) })}</span>
        <DeadlineText iso={d.collectBy} className="text-sm" />
      </p>
    </Link>
  )
}
