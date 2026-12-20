import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle, ArrowLeft, BadgeCheck, CheckCircle2, Clock, ExternalLink, Flag, Home, Info, MapPin, Salad, Snowflake,
  Sparkles, UtensilsCrossed, XCircle,
} from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { DeadlineText, DietDot } from '../../components/DonationCard'
import { MapView, urgencyTone } from '../../components/MapView'
import {
  Alert, Badge, Button, ButtonLink, Card, DefinitionList, ErrorState, Modal, PageSpinner, StatusBadge, TextArea, TextInput,
  UrgencyBadge, fieldError,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, get, idempotencyKey, post } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { cx, formatDateTime, formatKm, formatNumber, timeLeft } from '../../lib/format'
import { useToast } from '../../lib/toast'
import { isRequester, type Donation, type Reservation, type SafetyCheck } from '../../lib/types'

const HOLD_MINUTES = 45 // backend default RESERVATION_HOLD_MINUTES

function Gallery({ urls, category }: { urls: string[]; category: string }) {
  const [i, setI] = useState(0)
  if (urls.length === 0) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center rounded-card bg-gradient-to-br from-brand-50 to-brand-100 text-brand-300">
        {category === 'PREPARED_MEALS' ? <UtensilsCrossed className="size-16" /> : <Salad className="size-16" />}
      </div>
    )
  }
  return (
    <div>
      <img src={urls[i]} alt="" className="aspect-[16/9] w-full rounded-card object-cover ring-1 ring-line" />
      {urls.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {urls.map((u, idx) => (
            <button key={u} type="button" onClick={() => setI(idx)} aria-label={`Photo ${idx + 1}`} aria-pressed={i === idx}
              className={cx('size-16 shrink-0 overflow-hidden rounded-xl ring-2', i === idx ? 'ring-brand-600' : 'ring-transparent opacity-70 hover:opacity-100')}>
              <img src={u} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function SafetyList({ checks }: { checks: SafetyCheck[] }) {
  const { t } = useI18n()
  const icon = (o: string) =>
    o === 'PASS' ? <CheckCircle2 className="size-4 text-brand-600" /> : o === 'FAIL' ? <XCircle className="size-4 text-red-600" /> : <AlertTriangle className="size-4 text-amber-600" />
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{t('donation.safety')}</h2>
      <ul className="mt-3 space-y-2.5 text-sm">
        {checks.map((c, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-0.5 shrink-0" aria-label={c.outcome}>{icon(c.outcome)}</span>
            <span>{c.message}{c.humanReview && <Badge tone="amber" className="ml-2">Review</Badge>}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted">{t('donation.safetyNote')}</p>
    </Card>
  )
}

function ReserveDialog({ d, open, onClose }: { d: Donation; open: boolean; onClose: () => void }) {
  const { t, tx, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const wholeUnits = d.unit === 'SERVINGS' || d.unit === 'PACKETS' || d.unit === 'ITEMS'
  const [qty, setQty] = useState(String(Math.min(d.availableQuantity, wholeUnits ? Math.floor(d.availableQuantity) : d.availableQuantity)))
  const [note, setNote] = useState('')
  // One key per dialog opening: a double click or a retry after a network error books only once.
  const key = useRef(idempotencyKey())

  const reserve = useMutation({
    mutationFn: () => post<Reservation>('/api/reservations', { donationId: d.id, quantity: Number(qty), note: note.trim() || null },
      { 'Idempotency-Key': key.current }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['public', 'donations'] })
      qc.invalidateQueries({ queryKey: ['reservations'] })
      toast({ kind: 'success', title: t('donation.reserved') })
      navigate('/dashboard/reservations')
    },
  })
  const err = reserve.error instanceof ApiError ? reserve.error : null
  const n = Number(qty)
  const invalid = !qty || Number.isNaN(n) || n <= 0 || n > d.availableQuantity || (wholeUnits && !Number.isInteger(n))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!invalid) reserve.mutate()
  }

  return (
    <Modal open={open} onClose={onClose} title={t('donation.reserveTitle')}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button type="submit" form="reserve-form" loading={reserve.isPending} disabled={invalid}>{t('donation.reserve')}</Button>
      </>}>
      <form id="reserve-form" onSubmit={submit} className="space-y-4" noValidate>
        <p className="font-medium">{d.title}</p>
        {reserve.error && !err?.fieldErrors?.quantity && <Alert tone="error">{err?.message ?? String(reserve.error)}</Alert>}
        <TextInput label={t('donation.reserveQty')} type="number" inputMode="decimal" min={wholeUnits ? 1 : 0.01} step={wholeUnits ? 1 : 0.01}
          max={d.availableQuantity} required value={qty} onChange={(e) => setQty(e.target.value)}
          hint={t('donation.available', { qty: formatNumber(d.availableQuantity, lang, 2), unit: tx(`unit.${d.unit}`), total: formatNumber(d.quantity, lang, 2) })}
          error={fieldError(err?.fieldErrors, 'quantity')} />
        <TextArea label={t('donation.reserveNote')} optional maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        <Alert tone="info">{t('donation.reserveHold', { minutes: HOLD_MINUTES })}</Alert>
      </form>
    </Modal>
  )
}

export function DonationDetailPage() {
  const { id = '' } = useParams()
  const { t, tx, pick, lang } = useI18n()
  const { user } = useAuth()
  const location = useLocation()
  const [reserving, setReserving] = useState(false)
  const q = useQuery({
    queryKey: ['public', 'donations', 'detail', id, user?.id ?? null],
    queryFn: () => get<Donation>(`/api/public/donations/${encodeURIComponent(id)}`),
    refetchInterval: 60_000,
  })

  const c = pick({
    en: {
      back: 'Back to listings',
      notAvailable: 'This listing can no longer be reserved.',
      notEligible: 'This listing is not a match for your organization',
      signInBody: 'NGOs and recipient organizations can reserve this food for free.',
      notRequester: 'Only NGOs and recipient organizations can reserve food.',
      owner: 'This is your listing.',
      manage: 'Manage listing',
      verifyEmail: 'Confirm your email address first: open the link we sent you.',
      unverifiedDonor: 'This donor is not verified yet. Inspect the food carefully at pickup.',
      contact: 'Pickup details',
      instructions: 'Instructions',
      points: 'pts',
    },
    hi: {
      back: 'लिस्टिंग पर वापस',
      notAvailable: 'यह लिस्टिंग अब आरक्षित नहीं की जा सकती।',
      notEligible: 'यह लिस्टिंग आपकी संस्था के लिए उपयुक्त नहीं है',
      signInBody: 'एनजीओ और प्राप्तकर्ता संस्थाएँ यह भोजन मुफ़्त आरक्षित कर सकती हैं।',
      notRequester: 'केवल एनजीओ और प्राप्तकर्ता संस्थाएँ भोजन आरक्षित कर सकती हैं।',
      owner: 'यह आपकी लिस्टिंग है।',
      manage: 'लिस्टिंग सँभालें',
      verifyEmail: 'पहले अपना ईमेल पता पुष्टि करें: हमारा भेजा लिंक खोलें।',
      unverifiedDonor: 'यह दाता अभी सत्यापित नहीं है। उठाते समय भोजन ध्यान से जाँचें।',
      contact: 'पिकअप जानकारी',
      instructions: 'निर्देश',
      points: 'अंक',
    },
  })

  if (q.isPending) return <PageSpinner />
  if (q.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
        <ButtonLink to="/donations" variant="secondary" className="mt-6"><ArrowLeft className="size-4" />{c.back}</ButtonLink>
      </div>
    )
  }
  const d = q.data
  const isOwner = d.canEdit || (user != null && d.donorId === user.id)
  // The query refetches every minute, so this stays current enough for a pickup deadline.
  const open = d.status === 'AVAILABLE' && timeLeft(d.collectBy) != null && d.availableQuantity > 0

  let action
  if (isOwner) {
    action = <><p className="text-sm text-muted">{c.owner}</p><ButtonLink to={`/dashboard/donations/${d.id}`} className="w-full">{c.manage}</ButtonLink></>
  } else if (!open) {
    action = <Alert tone="info">{c.notAvailable}</Alert>
  } else if (!user) {
    action = <>
      <p className="text-sm text-muted">{c.signInBody}</p>
      <ButtonLink to={`/login?next=${encodeURIComponent(location.pathname)}`} className="w-full" size="lg">{t('donation.signInToReserve')}</ButtonLink>
    </>
  } else if (!isRequester(user.role)) {
    action = <Alert tone="info">{c.notRequester}</Alert>
  } else if (!user.emailVerified) {
    action = <Alert tone="warning">{c.verifyEmail}</Alert>
  } else if (d.canReserve) {
    action = <Button size="lg" className="w-full" onClick={() => setReserving(true)}>{t('donation.reserve')}</Button>
  } else {
    action = <Alert tone="warning" title={c.notEligible}>{d.match?.reason}</Alert>
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/donations" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> {c.back}
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <Gallery urls={d.imageUrls} category={d.category} />

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <UrgencyBadge urgency={d.urgency} />
              {d.status !== 'AVAILABLE' && <StatusBadge status={d.status} />}
              {d.household && <Badge tone="violet"><Home className="size-3" />{t('donation.household')}</Badge>}
            </div>
            <h1 className="mt-3 text-3xl font-bold text-balance">{d.title}</h1>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted">
              <DietDot diet={d.diet} /> {tx(`category.${d.category}`)} · {tx(`diet.${d.diet}`)} · {tx(`foodType.${d.foodType}`)}
            </p>
            {d.description && <p className="mt-4 whitespace-pre-line text-pretty">{d.description}</p>}
          </div>

          <Card className="p-5">
            <DefinitionList items={[
              { label: t('donation.quantity'), value: `${formatNumber(d.quantity, lang, 2)} ${tx(`unit.${d.unit}`)}${d.estimatedWeightKg != null ? ` (≈ ${formatNumber(d.estimatedWeightKg, lang, 1)} kg)` : ''}` },
              { label: t('donation.collectBy'), value: <>{formatDateTime(d.collectBy, lang)} · <DeadlineText iso={d.collectBy} /></> },
              { label: t('donation.preparedAt'), value: formatDateTime(d.preparedAt, lang) },
              { label: t('donation.bestBefore'), value: d.bestBefore ? formatDateTime(d.bestBefore, lang) : null },
              { label: t('donation.storage'), value: <span className="inline-flex items-center gap-1.5">{d.storage !== 'ROOM_TEMPERATURE' && <Snowflake className="size-4 text-sky-600" />}{tx(`storage.${d.storage}`)}</span> },
              { label: t('donation.allergens'), value: d.allergens.length ? d.allergens.map((a) => tx(`allergen.${a}`)).join(', ') : t('donation.noAllergens') },
            ]} />
          </Card>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><MapPin className="size-5 text-brand-600" />{t('donation.pickup')}: {d.city}{d.distanceKm != null && <span className="font-normal text-muted">· {t('donation.distance', { km: formatKm(d.distanceKm) })}</span>}</h2>
            <MapView className="h-72" markers={[{ id: d.id, lat: d.latitude, lng: d.longitude, approximate: d.locationApproximate, tone: urgencyTone(d.urgency), title: d.title }]} />
            {d.locationApproximate && <p className="mt-2 flex items-center gap-1.5 text-sm text-muted"><Info className="size-4" />{t('donation.approxLocation')}</p>}
          </section>

          {d.safetyChecks && d.safetyChecks.length > 0 && <SafetyList checks={d.safetyChecks} />}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <p className="text-sm text-muted">{t('donation.quantity')}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {formatNumber(d.availableQuantity, lang, 2)} <span className="text-base font-medium text-muted">/ {formatNumber(d.quantity, lang, 2)} {tx(`unit.${d.unit}`)}</span>
            </p>
            <p className="mt-2 flex items-center gap-2 text-sm"><Clock className="size-4 text-muted" /><DeadlineText iso={d.collectBy} /></p>
            <div className="mt-5 space-y-3">{action}</div>
          </Card>

          {d.pickupAddress && (
            <Card className="p-5">
              <h2 className="font-semibold">{c.contact}</h2>
              <p className="mt-2 text-sm whitespace-pre-line">{d.pickupAddress}</p>
              {d.pickupInstructions && <p className="mt-3 text-sm"><span className="text-muted">{c.instructions}: </span>{d.pickupInstructions}</p>}
              {d.directionsUrl && (
                <a href={d.directionsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                  {t('donation.directions')} <ExternalLink className="size-4" />
                </a>
              )}
            </Card>
          )}

          <Card className="p-5">
            <p className="text-sm text-muted">{t('donation.donor')}</p>
            <p className="mt-1 flex items-center gap-2 font-semibold">
              {d.household ? <Home className="size-4 text-muted" /> : <BadgeCheck className={cx('size-4', d.donorVerified ? 'text-brand-600' : 'text-muted')} />}
              {d.donorName}
              <Badge tone={d.donorVerified ? 'green' : 'gray'} className="ml-auto">{d.donorVerified ? t('common.verified') : t('common.unverified')}</Badge>
            </p>
            {!d.donorVerified && !isOwner && <p className="mt-2 text-xs text-muted">{c.unverifiedDonor}</p>}
          </Card>

          {d.match && (
            <Card className="p-5">
              <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 text-brand-600" />{t('donation.matchScore')}
                <span className="ml-auto text-2xl font-bold tabular-nums">{d.match.score}<span className="text-sm font-medium text-muted">/100</span></span>
              </h2>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-medium text-brand-700">{t('donation.whyMatch')}</summary>
                <ul className="mt-3 space-y-3">
                  {d.match.breakdown.map((b) => (
                    <li key={b.name}>
                      <div className="flex justify-between font-medium"><span>{tx(`match.${b.name}`)}</span><span className="tabular-nums">{b.points}/{b.max} {c.points}</span></div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-brand-50"><div className="h-full rounded-full bg-brand-500" style={{ width: `${b.max ? (b.points / b.max) * 100 : 0}%` }} /></div>
                      <p className="mt-1 text-xs text-muted">{b.explanation}</p>
                    </li>
                  ))}
                </ul>
              </details>
            </Card>
          )}

          {user && !isOwner && (
            <Link to={`/dashboard/complaints?new=1&donationId=${d.id}`} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-red-700">
              <Flag className="size-4" /> {t('donation.reportListing')}
            </Link>
          )}
        </aside>
      </div>

      {d.canReserve && reserving && <ReserveDialog d={d} open={reserving} onClose={() => setReserving(false)} />}
    </div>
  )
}
