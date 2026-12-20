import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Bike, CheckCircle2, ExternalLink, Flag, MapPin, Phone, Star, Truck, UserRound } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { DeadlineText } from '../../components/DonationCard'
import { MapView, urgencyTone, type MapMarker } from '../../components/MapView'
import {
  Alert, Badge, Button, ButtonLink, Card, EmptyState, ErrorState, Modal, PageHeader, PageSpinner, Pagination, Segmented, Spinner,
  StatusBadge, TextArea, UrgencyBadge,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { get, post } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { cx, formatDateTime, formatKm, formatNumber } from '../../lib/format'
import { useToast } from '../../lib/toast'
import type { Mission, MissionAction, MissionReviews, Page, VolunteerSuggestion } from '../../lib/types'
import { MissionRow, RowList } from './rows'

const ACTIVE = ['PENDING', 'ASSIGNED', 'PICKUP_STARTED', 'COLLECTED']

export function MyMissionsPage() {
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const [active, setActive] = useState<'active' | 'all'>('active')
  const [page, setPage] = useState(0)
  const q = useQuery({
    queryKey: ['missions', 'mine', active === 'active', page],
    queryFn: () => get<Page<Mission>>('/api/missions/mine', { active: active === 'active', page, size: 20 }),
  })
  const volunteer = user?.role === 'VOLUNTEER'
  const c = pick({
    en: { subVol: 'Pickups you have accepted. Update each step so the NGO and donor know where the food is.', subOrg: 'Pickups you have arranged for your reservations.', active: 'Active', all: 'All' },
    hi: { subVol: 'आपके स्वीकार किए गए पिकअप। हर चरण अपडेट करें ताकि NGO और दाता जानें कि भोजन कहाँ है।', subOrg: 'आपके आरक्षणों के लिए तय किए गए पिकअप।', active: 'सक्रिय', all: 'सभी' },
  })
  return (
    <>
      <PageHeader title={t('app.missions')} subtitle={volunteer ? c.subVol : c.subOrg}
        actions={volunteer ? <ButtonLink to="/dashboard/opportunities" variant="secondary">{t('app.opportunities')}</ButtonLink> : undefined} />
      <div className="mb-4">
        <Segmented label={t('common.filters')} value={active} onChange={(v) => { setActive(v); setPage(0) }}
          options={[{ value: 'active', label: c.active }, { value: 'all', label: c.all }]} />
      </div>
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<Truck className="size-6" />} title={t('mission.empty')} />
      ) : (
        <Card className="p-3">
          <RowList>{q.data.items.map((m) => <MissionRow key={m.id} m={m} />)}</RowList>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </Card>
      )}
    </>
  )
}

export function OpportunitiesPage() {
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const toast = useToast()
  const q = useQuery({ queryKey: ['missions', 'opportunities'], queryFn: () => get<Mission[]>('/api/missions/opportunities'), refetchInterval: 60_000 })
  const c = pick({
    en: { sub: 'Pickups near you that need a volunteer. The exact address is shown once you accept.', accepted: 'Mission accepted. Thank you!', to: 'Deliver to' },
    hi: { sub: 'आपके पास के पिकअप जिन्हें स्वयंसेवक चाहिए। स्वीकार करने के बाद सटीक पता दिखेगा।', accepted: 'मिशन स्वीकार हुआ। धन्यवाद!', to: 'पहुँचाना है' },
  })
  const accept = useMutation({
    mutationFn: (id: string) => post<Mission>(`/api/missions/${id}/accept`),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ['missions'] })
      toast({ kind: 'success', title: c.accepted })
      navigate(`/dashboard/missions/${m.id}`)
    },
    onError: (e) => {
      toast({ kind: 'error', title: t('common.error'), body: e.message })
      qc.invalidateQueries({ queryKey: ['missions', 'opportunities'] })
    },
  })
  return (
    <>
      <PageHeader title={t('app.opportunities')} subtitle={c.sub} />
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.length === 0 ? (
        <EmptyState icon={<Bike className="size-6" />} title={t('common.nothingHere')}>{t('mission.oppsEmpty')}</EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {q.data.map((m) => (
            <Card as="li" key={m.id} className="flex flex-col p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{m.donationTitle}</span>
                <UrgencyBadge urgency={m.urgency} />
              </div>
              <dl className="mt-3 grid gap-1.5 text-sm">
                <div className="flex gap-2"><dt className="text-muted">{t('donation.quantity')}:</dt><dd>{formatNumber(m.quantity, lang, 1)} {tx(`unit.${m.unit}`)}</dd></div>
                <div className="flex gap-2"><dt className="text-muted">{t('donation.pickup')}:</dt><dd>{m.pickupCity}{m.distanceKm != null && ` · ${formatKm(m.distanceKm)}`}</dd></div>
                {m.dropAddress && <div className="flex gap-2"><dt className="text-muted">{c.to}:</dt><dd>{m.dropAddress}</dd></div>}
                <div className="flex gap-2"><dt className="text-muted">{t('donation.collectBy')}:</dt><dd><DeadlineText iso={m.collectBy} /></dd></div>
                <div className="flex gap-2"><dt className="text-muted">{t('mission.coordinator')}:</dt><dd>{m.coordinatorName}</dd></div>
              </dl>
              <div className="mt-4 flex gap-2 pt-1">
                <Button loading={accept.isPending && accept.variables === m.id} disabled={accept.isPending} onClick={() => accept.mutate(m.id)}>
                  <CheckCircle2 className="size-4" />{t('action.ACCEPT')}
                </Button>
              </div>
            </Card>
          ))}
        </ul>
      )}
    </>
  )
}

// ---------------------------------------------------------------- detail

function Suggestions({ m }: { m: Mission }) {
  const { t, tx, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['missions', 'suggestions', m.id], queryFn: () => get<VolunteerSuggestion[]>(`/api/missions/${m.id}/volunteer-suggestions`) })
  const c = pick({ en: { assigned: 'Volunteer assigned. They have been notified.', now: 'Available now', active: '{n} active', reliability: 'Reliability {p}' },
    hi: { assigned: 'स्वयंसेवक नियुक्त। उन्हें सूचना भेज दी गई है।', now: 'अभी उपलब्ध', active: '{n} सक्रिय', reliability: 'विश्वसनीयता {p}' } })
  const assign = useMutation({
    mutationFn: (volunteerId: string) => post<Mission>(`/api/missions/${m.id}/assign`, { volunteerId }),
    onSuccess: (next) => {
      qc.setQueryData(['missions', 'detail', m.id], next)
      qc.invalidateQueries({ queryKey: ['missions', 'mine'] })
      toast({ kind: 'success', title: c.assigned })
    },
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{t('mission.suggested')}</h2>
      {q.isPending ? <div className="py-4"><Spinner /></div> : q.isError ? <ErrorState error={q.error} /> : q.data.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{t('mission.noSuggestions')}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          {q.data.map((s) => (
            <li key={s.volunteerId} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.name} <span className="font-normal text-muted">· {tx(`vehicle.${s.vehicleType}`)} · {formatKm(s.distanceKm)}</span></p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {s.availableNow && <Badge tone="green">{c.now}</Badge>}
                  {s.activeMissions > 0 && <Badge>{c.active.replace('{n}', String(s.activeMissions))}</Badge>}
                  {s.reliability != null && <Badge tone="blue">{c.reliability.replace('{p}', `${Math.round(s.reliability * 100)}%`)}</Badge>}
                </div>
                {s.reasons.length > 0 && <p className="mt-1 text-xs text-muted">{s.reasons.join(' · ')}</p>}
              </div>
              <Button size="sm" variant="secondary" loading={assign.isPending && assign.variables === s.volunteerId} disabled={assign.isPending}
                onClick={() => assign.mutate(s.volunteerId)}>{t('mission.assign')}</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Reviews({ m }: { m: Mission }) {
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['missions', 'reviews', m.id], queryFn: () => get<MissionReviews>(`/api/missions/${m.id}/reviews`) })
  const [ratings, setRatings] = useState<Record<string, number>>({})
  const [comments, setComments] = useState<Record<string, string>>({})
  const c = pick({ en: { thanks: 'Thank you for your rating.', stars: '{n} out of 5' }, hi: { thanks: 'रेटिंग के लिए धन्यवाद।', stars: '5 में से {n}' } })
  const send = useMutation({
    mutationFn: (subjectId: string) => post(`/api/missions/${m.id}/reviews`, { subjectId, rating: ratings[subjectId], comment: comments[subjectId]?.trim() || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['missions', 'reviews', m.id] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast({ kind: 'success', title: c.thanks })
    },
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  if (q.isPending || q.isError) return null
  const { canReview, reviews } = q.data
  if (canReview.length === 0 && reviews.length === 0) return null
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{t('mission.reviewTitle')}</h2>
      {canReview.length > 0 && <p className="mt-1 text-sm text-muted">{t('mission.reviewSub')}</p>}
      <div className="mt-4 grid gap-5">
        {canReview.map((p) => (
          <div key={p.userId} className="rounded-2xl bg-canvas p-4">
            <p className="font-medium">{p.name} <span className="font-normal text-muted">· {tx(`role.${p.role}`)}</span></p>
            <div role="radiogroup" aria-label={t('mission.rating')} className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={ratings[p.userId] === n} aria-label={c.stars.replace('{n}', String(n))}
                  onClick={() => setRatings((r) => ({ ...r, [p.userId]: n }))} className="rounded p-0.5">
                  <Star className={cx('size-6', (ratings[p.userId] ?? 0) >= n ? 'fill-amber-400 text-amber-400' : 'text-gray-300')} />
                </button>
              ))}
            </div>
            <TextArea wrapClass="mt-3" label={t('mission.comment')} optional rows={2} maxLength={1000} value={comments[p.userId] ?? ''}
              onChange={(e) => setComments((cm) => ({ ...cm, [p.userId]: e.target.value }))} />
            <Button className="mt-3" size="sm" disabled={!ratings[p.userId]} loading={send.isPending && send.variables === p.userId} onClick={() => send.mutate(p.userId)}>
              {t('mission.sendReview')}
            </Button>
          </div>
        ))}
        {reviews.length > 0 && (
          <ul className="space-y-3 text-sm">
            {reviews.map((r) => (
              <li key={r.id}>
                <span className="font-medium">{r.reviewerName}</span>
                <span className="ml-2 inline-flex items-center gap-0.5 align-middle" aria-label={c.stars.replace('{n}', String(r.rating))}>
                  {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={cx('size-3.5', r.rating >= n ? 'fill-amber-400 text-amber-400' : 'text-gray-300')} aria-hidden />)}
                </span>
                <span className="ml-2 text-muted">{formatDateTime(r.createdAt, lang)}</span>
                {r.comment && <p className="mt-0.5 text-muted">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function Contact({ label, name, phone, icon }: { label: string; name: string | null; phone: string | null; icon: ReactNode }) {
  if (!name) return null
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-brand-600">{icon}</span>
      <div className="text-sm">
        <p className="text-muted">{label}</p>
        <p className="font-medium">{name}</p>
        {phone && <a href={`tel:${phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 text-brand-800 hover:underline"><Phone className="size-3.5" />{phone}</a>}
      </div>
    </div>
  )
}

/** Actions that need a reason or a second look before they are sent. */
const NEEDS_NOTE: MissionAction[] = ['FAILED', 'CANCELLED', 'DECLINE']

export function MissionDetailPage() {
  const { id = '' } = useParams()
  const { pathname } = useLocation()
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [pending, setPending] = useState<MissionAction | null>(null)
  const [note, setNote] = useState('')
  const q = useQuery({ queryKey: ['missions', 'detail', id], queryFn: () => get<Mission>(`/api/missions/${id}`) })
  const c = pick({
    en: { back: 'Missions', pickupAt: 'Pickup', dropAt: 'Delivery', instructions: 'Instructions', approx: 'Approximate area. The exact address appears once a volunteer accepts.',
      done: 'Updated.', report: 'Report a problem', confirmCancel: 'Cancel this mission? Your reservation is released and the food goes back to the listing for others.',
      confirmDecline: 'Decline this mission? It goes back to other volunteers.', confirmFail: 'Tell the team what went wrong. The food is released if it was not collected.',
      failure: 'Problem reported', confirmed: 'Receipt confirmed', selfNote: 'Your team is collecting this food. Mark each step as it happens.',
      notesLabel: 'Notes' },
    hi: { back: 'मिशन', pickupAt: 'पिकअप', dropAt: 'डिलीवरी', instructions: 'निर्देश', approx: 'अनुमानित क्षेत्र। स्वयंसेवक के स्वीकार करने पर सटीक पता दिखेगा।',
      done: 'अपडेट हुआ।', report: 'समस्या बताएँ', confirmCancel: 'यह मिशन रद्द करें? आपका आरक्षण छूट जाएगा और भोजन दूसरों के लिए लिस्टिंग में वापस चला जाएगा।',
      confirmDecline: 'यह मिशन अस्वीकार करें? यह दूसरे स्वयंसेवकों के पास वापस जाएगा।', confirmFail: 'टीम को बताएँ क्या गलत हुआ। अगर भोजन नहीं उठाया गया तो वह छोड़ दिया जाएगा।',
      failure: 'समस्या दर्ज', confirmed: 'प्राप्ति की पुष्टि हुई', selfNote: 'आपकी टीम यह भोजन ले रही है। हर चरण होने पर दर्ज करें।',
      notesLabel: 'नोट' },
  })

  const act = useMutation({
    mutationFn: ({ action, text }: { action: MissionAction; text?: string }) => {
      const base = `/api/missions/${id}`
      if (action === 'ACCEPT') return post<Mission>(`${base}/accept`)
      if (action === 'DECLINE') return post<Mission>(`${base}/decline`, { note: text || null })
      if (action === 'CONFIRM_RECEIPT') return post<Mission>(`${base}/confirm-receipt`)
      return post<Mission>(`${base}/status`, { status: action, note: text || null })
    },
    onSuccess: (m) => {
      qc.setQueryData(['missions', 'detail', id], m)
      for (const k of ['missions', 'reservations', 'donations', 'dashboard']) qc.invalidateQueries({ queryKey: [k] })
      setPending(null)
      setNote('')
      toast({ kind: 'success', title: c.done })
    },
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })

  if (q.isPending) return <PageSpinner />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const m = q.data
  const isCoordinatorPending = m.status === 'PENDING' && m.allowedActions.includes('CANCELLED')

  const markers: MapMarker[] = [
    { id: 'pickup', lat: m.pickupLatitude, lng: m.pickupLongitude, tone: urgencyTone(m.urgency), title: c.pickupAt, approximate: m.pickupApproximate, popup: c.pickupAt },
  ]
  if (m.dropLatitude != null && m.dropLongitude != null) {
    markers.push({ id: 'drop', lat: m.dropLatitude, lng: m.dropLongitude, tone: 'blue', title: c.dropAt, popup: c.dropAt })
  }

  const onAction = (a: MissionAction) => (NEEDS_NOTE.includes(a) ? setPending(a) : act.mutate({ action: a }))
  const confirmText = pending === 'CANCELLED' ? c.confirmCancel : pending === 'DECLINE' ? c.confirmDecline : c.confirmFail

  return (
    <>
      <Link to={pathname.startsWith('/admin') ? '/admin/missions' : '/dashboard/missions'} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" />{c.back}</Link>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{m.donationTitle}<StatusBadge status={m.status} />{ACTIVE.includes(m.status) && <UrgencyBadge urgency={m.urgency} />}</span>}
        subtitle={<>{formatNumber(m.quantity, lang, 1)} {tx(`unit.${m.unit}`)} · {tx(`category.${m.category}`)}{ACTIVE.includes(m.status) && <> · <DeadlineText iso={m.collectBy} /></>}</>}
        actions={m.allowedActions.length > 0 ? (
          <>
            {m.allowedActions.map((a) => (
              <Button key={a} variant={NEEDS_NOTE.includes(a) ? (a === 'DECLINE' ? 'secondary' : 'danger') : 'primary'}
                loading={act.isPending && act.variables?.action === a} disabled={act.isPending} onClick={() => onAction(a)}>
                {tx(`action.${a}`)}
              </Button>
            ))}
          </>
        ) : undefined} />

      <div className="grid gap-6">
        {m.selfPickup && ACTIVE.includes(m.status) && <Alert tone="info">{c.selfNote}</Alert>}
        {m.failureReason && <Alert tone="error" title={c.failure}>{m.failureReason}</Alert>}
        {m.deliveryConfirmedAt && <Alert tone="success" title={c.confirmed}>{formatDateTime(m.deliveryConfirmedAt, lang)}</Alert>}

        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="grid content-start gap-6">
            <MapView markers={markers} className="h-72" />
            <div className="grid gap-6 sm:grid-cols-2">
              <Card className="p-5">
                <h2 className="mb-2 flex items-center gap-2 font-semibold"><MapPin className="size-4 text-brand-600" />{c.pickupAt}</h2>
                <p className="text-sm">{m.pickupAddress ?? m.pickupCity}</p>
                {m.pickupApproximate && <p className="mt-1 text-xs text-muted">{c.approx}</p>}
                {m.pickupInstructions && <p className="mt-2 text-sm text-muted"><span className="font-medium text-ink">{c.instructions}:</span> {m.pickupInstructions}</p>}
                {m.pickupDirectionsUrl && (
                  <a href={m.pickupDirectionsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-800 hover:underline">
                    {t('donation.directions')}<ExternalLink className="size-3.5" />
                  </a>
                )}
              </Card>
              {!m.selfPickup && (
                <Card className="p-5">
                  <h2 className="mb-2 flex items-center gap-2 font-semibold"><Truck className="size-4 text-sky-600" />{c.dropAt}</h2>
                  <p className="text-sm">{m.dropAddress ?? '–'}</p>
                  {m.dropDirectionsUrl && (
                    <a href={m.dropDirectionsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-800 hover:underline">
                      {t('donation.directions')}<ExternalLink className="size-3.5" />
                    </a>
                  )}
                </Card>
              )}
            </div>
            {isCoordinatorPending && !m.selfPickup && <Suggestions m={m} />}
            {m.status === 'DELIVERED' && <Reviews m={m} />}
          </div>

          <div className="grid content-start gap-6">
            <Card className="grid gap-4 p-5">
              <h2 className="font-semibold">{t('mission.contacts')}</h2>
              <Contact label={t('donation.donor')} name={m.donorName} phone={m.donorPhone} icon={<UserRound className="size-4" />} />
              <Contact label={t('mission.coordinator')} name={m.coordinatorName} phone={m.coordinatorPhone} icon={<UserRound className="size-4" />} />
              <Contact label={t('mission.volunteerLabel')} name={m.volunteerName} phone={m.volunteerPhone} icon={<Bike className="size-4" />} />
              {m.notes && <p className="text-sm text-muted"><span className="font-medium text-ink">{c.notesLabel}:</span> {m.notes}</p>}
            </Card>
            {m.events && m.events.length > 0 && (
              <Card className="p-5">
                <h2 className="mb-3 font-semibold">{t('mission.timeline')}</h2>
                <ol className="space-y-3 border-l-2 border-line pl-4 text-sm">
                  {m.events.map((e, i) => (
                    <li key={i} className="relative">
                      <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-brand-500 ring-2 ring-white" aria-hidden />
                      <span className="font-medium">{tx(`status.${e.toStatus}`)}</span>
                      <span className="text-muted"> · {formatDateTime(e.createdAt, lang)}</span>
                      {e.note && <p className="text-muted">{e.note}</p>}
                    </li>
                  ))}
                </ol>
              </Card>
            )}
            {!pathname.startsWith('/admin') && (
              <Link to={`/dashboard/complaints?new=1&donationId=${m.donationId}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-red-700">
                <Flag className="size-4" />{c.report}
              </Link>
            )}
          </div>
        </div>
      </div>

      <Modal open={pending != null} onClose={() => setPending(null)} title={pending ? tx(`action.${pending}`) : ''}
        footer={<>
          <Button variant="secondary" onClick={() => setPending(null)}>{t('common.back')}</Button>
          <Button variant={pending === 'DECLINE' ? 'primary' : 'danger'} loading={act.isPending} disabled={pending === 'FAILED' && !note.trim()}
            onClick={() => pending && act.mutate({ action: pending, text: note.trim() })}>
            {pending ? tx(`action.${pending}`) : ''}
          </Button>
        </>}>
        <p className="mb-4 text-sm text-muted">{confirmText}</p>
        <TextArea label={pending === 'FAILED' ? t('mission.failureReason') : t('common.reason')} optional={pending !== 'FAILED'} maxLength={300}
          value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </>
  )
}
