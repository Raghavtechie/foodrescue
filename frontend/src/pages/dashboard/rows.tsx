// Compact rows for the dashboard lists: listings, reservations and missions.
import { ChevronRight, Clock, MapPin, Truck, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DeadlineText } from '../../components/DonationCard'
import { StatusBadge, UrgencyBadge } from '../../components/ui'
import { useI18n } from '../../i18n'
import { isActiveListing } from '../../lib/dashboard'
import { formatDateTime, formatKm, formatNumber, relativeTime } from '../../lib/format'
import type { Donation, Mission, Reservation } from '../../lib/types'


function Row({ to, title, badges, meta, aside }: { to: string; title: ReactNode; badges: ReactNode; meta: ReactNode; aside?: ReactNode }) {
  return (
    <li>
      <Link to={to} className="group flex items-center gap-4 rounded-2xl px-4 py-3.5 transition-colors hover:bg-canvas focus-visible:bg-canvas">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold group-hover:text-brand-800">{title}</span>
            {badges}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">{meta}</div>
        </div>
        {aside}
        <ChevronRight className="size-5 shrink-0 text-gray-300 group-hover:text-brand-600" aria-hidden />
      </Link>
    </li>
  )
}

export function RowList({ children }: { children: ReactNode }) {
  return <ul className="-mx-2 divide-y divide-line/70">{children}</ul>
}

export function ListingRow({ d }: { d: Donation }) {
  const { tx, lang } = useI18n()
  return (
    <Row to={`/dashboard/donations/${d.id}`} title={d.title}
      badges={<><StatusBadge status={d.status} />{isActiveListing(d) && <UrgencyBadge urgency={d.urgency} />}</>}
      meta={
        <>
          <span>{formatNumber(d.availableQuantity, lang, 1)} / {formatNumber(d.quantity, lang, 1)} {tx(`unit.${d.unit}`)}</span>
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />
            {isActiveListing(d) ? <DeadlineText iso={d.collectBy} /> : formatDateTime(d.collectBy, lang)}
          </span>
        </>
      } />
  )
}

export function ReservationRow({ r }: { r: Reservation }) {
  const { t, tx, lang } = useI18n()
  return (
    <Row to={r.missionId != null ? `/dashboard/missions/${r.missionId}` : '/dashboard/reservations'} title={r.donationTitle}
      badges={<><StatusBadge status={r.status} />{r.missionStatus != null && <StatusBadge status={r.missionStatus} />}</>}
      meta={
        <>
          <span>{formatNumber(r.quantity, lang, 1)} {tx(`unit.${r.unit}`)}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{r.donationCity}</span>
          {r.status === 'HELD'
            ? <span className="font-medium text-amber-700">{t('res.expiresIn', { time: relativeTime(r.expiresAt, lang) })}</span>
            : <span>{t('donation.collectBy')}: {formatDateTime(r.collectBy, lang)}</span>}
        </>
      } />
  )
}

export function MissionRow({ m, base = '/dashboard' }: { m: Mission; base?: string }) {
  const { t, tx, lang } = useI18n()
  return (
    <Row to={`${base}/missions/${m.id}`} title={m.donationTitle}
      badges={<><StatusBadge status={m.status} /><UrgencyBadge urgency={m.urgency} /></>}
      meta={
        <>
          <span>{formatNumber(m.quantity, lang, 1)} {tx(`unit.${m.unit}`)}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{m.pickupCity}{m.distanceKm != null && ` · ${formatKm(m.distanceKm)}`}</span>
          <span className="inline-flex items-center gap-1">
            {m.selfPickup ? <UserRound className="size-3.5" aria-hidden /> : <Truck className="size-3.5" aria-hidden />}
            {m.selfPickup ? t('mission.selfPickup') : (m.volunteerName ?? t('status.PENDING'))}
          </span>
          {['PENDING', 'ASSIGNED', 'PICKUP_STARTED', 'COLLECTED'].includes(m.status) && (
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden /><DeadlineText iso={m.collectBy} /></span>
          )}
        </>
      } />
  )
}
