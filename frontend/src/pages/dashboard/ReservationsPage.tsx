import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, Clock, History, MapPin, Search, Truck, UserRound, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Alert, Button, ButtonLink, Card, EmptyState, ErrorState, Modal, PageHeader, PageSpinner, Pagination, Segmented, Spinner,
  StatusBadge, TextArea, TextInput, fieldError,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, get, post } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { formatDateTime, formatNumber, relativeTime } from '../../lib/format'
import { useToast } from '../../lib/toast'
import type { Mission, Page, Reservation, StatusEvent } from '../../lib/types'

function HistoryList({ id }: { id: string }) {
  const { tx, lang } = useI18n()
  const q = useQuery({ queryKey: ['reservations', 'history', id], queryFn: () => get<StatusEvent[]>(`/api/reservations/${id}/history`) })
  if (q.isPending) return <Spinner />
  if (q.isError) return <ErrorState error={q.error} />
  return (
    <ol className="space-y-2 border-l-2 border-line pl-4 text-sm">
      {q.data.map((e, i) => (
        <li key={i}>
          <span className="font-medium">{tx(`status.${e.toStatus}`)}</span>
          <span className="text-muted"> · {formatDateTime(e.createdAt, lang)}</span>
          {e.note && <p className="text-muted">{e.note}</p>}
        </li>
      ))}
    </ol>
  )
}

function ArrangePickup({ r, onClose }: { r: Reservation; onClose: () => void }) {
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const recipient = user?.role === 'RECIPIENT'
  const [mode, setMode] = useState<'self' | 'volunteer'>(recipient ? 'self' : 'volunteer')
  const [drop, setDrop] = useState('')
  const [notes, setNotes] = useState('')
  const c = pick({
    en: { recipientNote: 'Recipients collect the food themselves.', selfBody: 'Someone from your team collects the food and marks each step in the app.',
      volBody: 'We post the pickup to verified volunteers near the food. You can also choose one yourself on the next screen if your organization is verified.',
      dropHint: 'Leave blank to use your organization address.', created: 'Pickup arranged.', notesLabel: 'Notes for the volunteer' },
    hi: { recipientNote: 'प्राप्तकर्ता भोजन स्वयं ले जाते हैं।', selfBody: 'आपकी टीम का कोई व्यक्ति भोजन लेगा और ऐप में हर चरण दर्ज करेगा।',
      volBody: 'हम पिकअप को भोजन के पास के सत्यापित स्वयंसेवकों को भेजते हैं। यदि आपका संगठन सत्यापित है तो अगली स्क्रीन पर आप खुद भी किसी को चुन सकते हैं।',
      dropHint: 'संगठन का पता इस्तेमाल करने के लिए खाली छोड़ें।', created: 'पिकअप तय हो गया।', notesLabel: 'स्वयंसेवक के लिए नोट' },
  })
  const create = useMutation({
    mutationFn: () => post<Mission>('/api/missions', {
      reservationId: r.id, selfPickup: mode === 'self', dropAddress: mode === 'volunteer' ? drop.trim() || null : null, notes: notes.trim() || null,
    }),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ['reservations'] })
      qc.invalidateQueries({ queryKey: ['missions'] })
      toast({ kind: 'success', title: c.created })
      onClose()
      navigate(`/dashboard/missions/${m.id}`)
    },
  })
  const apiErr = create.error instanceof ApiError ? create.error : null
  return (
    <Modal open onClose={onClose} title={t('res.arrange')}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button loading={create.isPending} onClick={() => create.mutate()}>{t('mission.create')}</Button>
      </>}>
      <div className="grid gap-5">
        <p className="text-sm"><span className="font-semibold">{r.donationTitle}</span> · {r.donationCity}</p>
        {recipient ? <Alert tone="info">{c.recipientNote}</Alert> : (
          <Segmented label={t('res.arrange')} value={mode} onChange={setMode} options={[
            { value: 'volunteer', label: <span className="inline-flex items-center gap-1.5"><Truck className="size-4" />{t('mission.volunteer')}</span> },
            { value: 'self', label: <span className="inline-flex items-center gap-1.5"><UserRound className="size-4" />{t('mission.selfPickup')}</span> },
          ]} />
        )}
        <p className="text-sm text-muted">{mode === 'self' ? c.selfBody : c.volBody}</p>
        {mode === 'volunteer' && (
          <TextInput label={t('mission.dropAddress')} optional hint={c.dropHint} value={drop} onChange={(e) => setDrop(e.target.value)} maxLength={300}
            error={fieldError(apiErr?.fieldErrors, 'dropAddress')} />
        )}
        <TextArea label={mode === 'volunteer' ? c.notesLabel : t('common.notes')} optional value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        {create.isError && <Alert tone="error">{create.error.message}</Alert>}
      </div>
    </Modal>
  )
}

function ReservationCard({ r }: { r: Reservation }) {
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [arrange, setArrange] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const c = pick({ en: { cancelled: 'Reservation cancelled. The food is available to others again.', cancelBody: 'The food goes back to the listing so others can reserve it.', viewMission: 'View pickup' },
    hi: { cancelled: 'आरक्षण रद्द हुआ। भोजन फिर से दूसरों के लिए उपलब्ध है।', cancelBody: 'भोजन लिस्टिंग में वापस चला जाएगा ताकि दूसरे इसे आरक्षित कर सकें।', viewMission: 'पिकअप देखें' } })
  const cancel = useMutation({
    mutationFn: () => post<Reservation>(`/api/reservations/${r.id}/cancel`, { reason: reason.trim() || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reservations'] })
      qc.invalidateQueries({ queryKey: ['missions'] })
      qc.invalidateQueries({ queryKey: ['public', 'donations'] })
      setCancelOpen(false)
      toast({ kind: 'success', title: c.cancelled })
    },
  })
  const held = r.status === 'HELD'
  const cancellable = held || (r.status === 'CONFIRMED' && (r.missionStatus == null || r.missionStatus === 'PENDING' || r.missionStatus === 'ASSIGNED'))
  return (
    <Card as="li" className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/donations/${r.donationId}`} className="font-semibold hover:text-brand-800 hover:underline">{r.donationTitle}</Link>
            <StatusBadge status={r.status} />
            {r.missionStatus != null && <StatusBadge status={r.missionStatus} />}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <span>{formatNumber(r.quantity, lang, 1)} {tx(`unit.${r.unit}`)}</span>
            <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{r.donationCity}</span>
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{t('donation.collectBy')}: {formatDateTime(r.collectBy, lang)}</span>
          </div>
          {held && <p className="mt-2 text-sm font-semibold text-amber-700">{t('res.expiresIn', { time: relativeTime(r.expiresAt, lang) })}</p>}
          {r.note && <p className="mt-2 text-sm text-muted">“{r.note}”</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {held && <Button size="sm" onClick={() => setArrange(true)}><Truck className="size-4" />{t('res.arrange')}</Button>}
          {r.missionId != null && <ButtonLink size="sm" variant="secondary" to={`/dashboard/missions/${r.missionId}`}>{c.viewMission}</ButtonLink>}
          {cancellable && <Button size="sm" variant="ghost" onClick={() => setCancelOpen(true)}><XCircle className="size-4" />{t('res.cancel')}</Button>}
          <Button size="sm" variant="ghost" aria-expanded={showHistory} onClick={() => setShowHistory((s) => !s)}><History className="size-4" />{t('res.history')}</Button>
        </div>
      </div>
      {showHistory && <div className="mt-4"><HistoryList id={r.id} /></div>}
      {arrange && <ArrangePickup r={r} onClose={() => setArrange(false)} />}
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title={t('res.cancel')}
        footer={<>
          <Button variant="secondary" onClick={() => setCancelOpen(false)}>{t('common.back')}</Button>
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>{t('res.cancel')}</Button>
        </>}>
        <p className="mb-4 text-sm text-muted">{c.cancelBody}</p>
        <TextArea label={t('common.reason')} optional maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        {cancel.isError && <Alert tone="error" className="mt-4">{cancel.error.message}</Alert>}
      </Modal>
    </Card>
  )
}

export function ReservationsPage() {
  const { t, pick } = useI18n()
  const [active, setActive] = useState<'active' | 'all'>('active')
  const [page, setPage] = useState(0)
  const q = useQuery({
    queryKey: ['reservations', 'mine', active === 'active', page],
    queryFn: () => get<Page<Reservation>>('/api/reservations/mine', { active: active === 'active', page, size: 20 }),
  })
  const c = pick({ en: { sub: 'Food you have reserved. Arrange a pickup before the hold ends, or it goes back to the listing.', active: 'Active', all: 'All' },
    hi: { sub: 'आपके द्वारा आरक्षित भोजन। होल्ड ख़त्म होने से पहले पिकअप तय करें, वरना यह लिस्टिंग में वापस चला जाएगा।', active: 'सक्रिय', all: 'सभी' } })
  return (
    <>
      <PageHeader title={t('app.reservations')} subtitle={c.sub} actions={<ButtonLink to="/donations" variant="secondary"><Search className="size-4" />{t('nav.findFood')}</ButtonLink>} />
      <div className="mb-4">
        <Segmented label={t('common.filters')} value={active} onChange={(v) => { setActive(v); setPage(0) }}
          options={[{ value: 'active', label: c.active }, { value: 'all', label: c.all }]} />
      </div>
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<ClipboardList className="size-6" />} title={t('common.nothingHere')} action={<ButtonLink to="/donations">{t('nav.findFood')}</ButtonLink>}>
          {t('res.empty')}
        </EmptyState>
      ) : (
        <>
          <ul className="grid gap-4">{q.data.items.map((r) => <ReservationCard key={r.id} r={r} />)}</ul>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  )
}
