import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bike, Building2, CheckCircle2, Flag, Home, Package, ScrollText, Truck, UserX, XCircle } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DeadlineText } from '../../components/DonationCard'
import {
  Alert, Badge, Button, Card, EmptyState, ErrorState, Modal, PageHeader, PageSpinner, Pagination, SelectInput, StatusBadge, TextArea,
  TextInput,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { get, post } from '../../lib/api'
import { cx, formatDateTime, formatNumber, formatPercent } from '../../lib/format'
import { useToast } from '../../lib/toast'
import {
  COMPLAINT_CATEGORIES, type AdminOverview, type AuditEntry, type Complaint, type ComplaintStatus, type Donation, type Mission,
  type MissionStatus, type Page, type QueueSummary,
} from '../../lib/types'
import { MissionRow, RowList } from '../dashboard/rows'

/** A plain, accessible data table used across the admin screens. */
export function Table({ head, children, empty }: { head: ReactNode[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-card bg-white shadow-card ring-1 ring-line/70">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-line bg-canvas/60 text-xs font-semibold tracking-wide text-muted uppercase">
          <tr>{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line/70">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-8 text-center text-sm text-muted">—</p>}
    </div>
  )
}

export const td = 'px-4 py-3 align-top'

// ---------------------------------------------------------------- queues

function QueueTile({ to, icon, label, count, tone }: { to: string; icon: ReactNode; label: string; count: number; tone?: 'warn' }) {
  return (
    <Link to={to} className={cx('flex items-center gap-4 rounded-card bg-white p-5 shadow-card ring-1 transition-colors hover:ring-brand-300',
      count > 0 && tone === 'warn' ? 'ring-amber-300' : 'ring-line/70')}>
      <span className={cx('rounded-2xl p-3', count > 0 ? 'bg-amber-50 text-amber-700' : 'bg-brand-50 text-brand-700')}>{icon}</span>
      <span>
        <span className="block text-3xl font-bold tabular-nums">{count}</span>
        <span className="text-sm text-muted">{label}</span>
      </span>
    </Link>
  )
}

export function AdminQueuesPage() {
  const { t, pick, lang } = useI18n()
  const q = useQuery({ queryKey: ['admin', 'queues'], queryFn: () => get<QueueSummary>('/api/admin/queues'), refetchInterval: 60_000 })
  const o = useQuery({ queryKey: ['admin', 'overview'], queryFn: () => get<AdminOverview>('/api/admin/analytics/overview'), staleTime: 120_000 })
  const c = pick({
    en: { sub: 'What needs a decision now. Older items first on each screen.', orgs: 'Organizations to verify', vols: 'Volunteers to verify', listings: 'Listings to review',
      open: 'Open reports', inReview: 'Reports in review', suspended: 'Suspended accounts', health: 'Last 30 days', fulfil: 'Food that reached people', expiry: 'Listings that expired',
      speed: 'Average minutes from assignment to pickup', active: 'Active donors / volunteers' },
    hi: { sub: 'जिन पर अभी निर्णय चाहिए। हर स्क्रीन पर पुराने पहले।', orgs: 'सत्यापन के लिए संगठन', vols: 'सत्यापन के लिए स्वयंसेवक', listings: 'जाँच के लिए लिस्टिंग',
      open: 'खुली शिकायतें', inReview: 'जाँच में शिकायतें', suspended: 'निलंबित खाते', health: 'पिछले 30 दिन', fulfil: 'लोगों तक पहुँचा भोजन', expiry: 'समाप्त हुई लिस्टिंग',
      speed: 'नियुक्ति से पिकअप तक औसत मिनट', active: 'सक्रिय दाता / स्वयंसेवक' },
  })
  return (
    <>
      <PageHeader title={t('app.adminQueues')} subtitle={c.sub} />
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <QueueTile to="/admin/listings" icon={<Package className="size-6" />} label={c.listings} count={q.data.donationsPendingReview} tone="warn" />
          <QueueTile to="/admin/organizations" icon={<Building2 className="size-6" />} label={c.orgs} count={q.data.organizationsPending} tone="warn" />
          <QueueTile to="/admin/volunteers" icon={<Bike className="size-6" />} label={c.vols} count={q.data.volunteersPending} tone="warn" />
          <QueueTile to="/admin/complaints" icon={<Flag className="size-6" />} label={c.open} count={q.data.complaintsOpen} tone="warn" />
          <QueueTile to="/admin/complaints?status=IN_REVIEW" icon={<ScrollText className="size-6" />} label={c.inReview} count={q.data.complaintsInReview} />
          <QueueTile to="/admin/users?status=SUSPENDED" icon={<UserX className="size-6" />} label={c.suspended} count={q.data.usersSuspended} />
        </div>
      )}
      {o.data && (
        <Card className="mt-6 p-6">
          <h2 className="mb-4 font-semibold">{c.health}</h2>
          <dl className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[
              [c.fulfil, formatPercent(o.data.fulfilmentRate30Days, lang)],
              [c.expiry, formatPercent(o.data.expiryRate30Days, lang)],
              [c.speed, o.data.avgMinutesAssignToCollect30Days != null ? formatNumber(o.data.avgMinutesAssignToCollect30Days, lang) : '–'],
              [c.active, `${formatNumber(o.data.activeDonors30Days, lang)} / ${formatNumber(o.data.activeVolunteers30Days, lang)}`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
    </>
  )
}

// ---------------------------------------------------------------- listing review

function ReviewCard({ d }: { d: Donation }) {
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [notes, setNotes] = useState('')
  const c = pick({
    en: { approved: 'Listing approved and published.', rejected: 'Listing rejected. The donor has been told.', reasonNeeded: 'Write a reason for the donor before rejecting.',
      household: 'Home kitchen', dup: 'May repeat another listing by this donor', notesLabel: 'Notes for the donor', approve: 'Approve', reject: 'Reject', unverified: 'Donor not verified' },
    hi: { approved: 'लिस्टिंग स्वीकृत और प्रकाशित।', rejected: 'लिस्टिंग अस्वीकृत। दाता को बता दिया गया।', reasonNeeded: 'अस्वीकार करने से पहले दाता के लिए कारण लिखें।',
      household: 'घर की रसोई', dup: 'इस दाता की किसी और लिस्टिंग जैसी हो सकती है', notesLabel: 'दाता के लिए नोट', approve: 'स्वीकार करें', reject: 'अस्वीकार करें', unverified: 'दाता सत्यापित नहीं' },
  })
  const review = useMutation({
    mutationFn: (approve: boolean) => post<Donation>(`/api/admin/donations/${d.id}/review`, { approve, notes: notes.trim() || null }),
    onSuccess: (_, approve) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      qc.invalidateQueries({ queryKey: ['public', 'donations'] })
      toast({ kind: 'success', title: approve ? c.approved : c.rejected })
    },
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  return (
    <Card as="li" className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link to={`/donations/${d.id}`} className="text-lg font-semibold hover:underline">{d.title}</Link>
        {d.household && <Badge tone="violet"><Home className="size-3" />{c.household}</Badge>}
        {!d.donorVerified && <Badge tone="amber">{c.unverified}</Badge>}
        {d.possibleDuplicateOf != null && <Badge tone="red">{c.dup}</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted">
        {d.donorName} · {d.city} · {formatNumber(d.quantity, lang, 1)} {tx(`unit.${d.unit}`)}
        {d.estimatedWeightKg != null && ` (≈ ${formatNumber(d.estimatedWeightKg, lang, 1)} kg)`} · {tx(`category.${d.category}`)} · {tx(`storage.${d.storage}`)}
      </p>
      <p className="mt-1 text-sm">{t('donation.preparedAt')}: {formatDateTime(d.preparedAt, lang)} · {t('donation.collectBy')}: <DeadlineText iso={d.collectBy} /></p>
      {d.description && <p className="mt-2 text-sm">{d.description}</p>}
      {d.imageUrls.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {d.imageUrls.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="" className="size-20 rounded-xl object-cover ring-1 ring-line" /></a>)}
        </div>
      )}
      {d.safetyChecks && (
        <ul className="mt-3 grid gap-1.5 text-sm">
          {d.safetyChecks.filter((s) => s.outcome !== 'PASS').map((s, i) => (
            <li key={i} className="flex gap-2"><Badge tone={s.outcome === 'FAIL' ? 'red' : 'amber'}>{s.outcome}</Badge><span>{s.message}</span></li>
          ))}
        </ul>
      )}
      <TextArea wrapClass="mt-4" label={c.notesLabel} optional rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button loading={review.isPending && review.variables === true} disabled={review.isPending} onClick={() => review.mutate(true)}>
          <CheckCircle2 className="size-4" />{c.approve}
        </Button>
        <Button variant="danger" loading={review.isPending && review.variables === false} disabled={review.isPending}
          onClick={() => (notes.trim() ? review.mutate(false) : toast({ kind: 'error', title: c.reasonNeeded }))}>
          <XCircle className="size-4" />{c.reject}
        </Button>
      </div>
    </Card>
  )
}

export function AdminListingsPage() {
  const { t, pick } = useI18n()
  const [page, setPage] = useState(0)
  const q = useQuery({ queryKey: ['admin', 'listings', page], queryFn: () => get<Page<Donation>>('/api/admin/donations/pending', { page, size: 20 }) })
  const c = pick({ en: { sub: 'Home-kitchen listings, listings from unverified businesses, very large quantities and anything a safety check flagged. Most urgent first.', empty: 'No listings are waiting for review.' },
    hi: { sub: 'घर की रसोई, असत्यापित व्यवसायों, बहुत बड़ी मात्रा और सुरक्षा जाँच में चिह्नित लिस्टिंग। सबसे ज़रूरी पहले।', empty: 'कोई लिस्टिंग जाँच का इंतज़ार नहीं कर रही।' } })
  return (
    <>
      <PageHeader title={t('app.adminListings')} subtitle={c.sub} />
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<CheckCircle2 className="size-6" />} title={c.empty} />
      ) : (
        <>
          <ul className="grid gap-4">{q.data.items.map((d) => <ReviewCard key={d.id} d={d} />)}</ul>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  )
}

// ---------------------------------------------------------------- complaints

function CloseComplaint({ x, onClose }: { x: Complaint; onClose: () => void }) {
  const { t, tx, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [outcome, setOutcome] = useState<'RESOLVED' | 'DISMISSED'>('RESOLVED')
  const [resolution, setResolution] = useState('')
  const c = pick({ en: { title: 'Close report', resolution: 'What was done (sent to the reporter)', closed: 'Report closed. The reporter has been told.' },
    hi: { title: 'शिकायत बंद करें', resolution: 'क्या किया गया (शिकायतकर्ता को भेजा जाएगा)', closed: 'शिकायत बंद। शिकायतकर्ता को बता दिया गया।' } })
  const close = useMutation({
    mutationFn: () => post<Complaint>(`/api/admin/complaints/${x.id}/close`, { outcome, resolution: resolution.trim() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast({ kind: 'success', title: c.closed })
      onClose()
    },
  })
  return (
    <Modal open onClose={onClose} title={c.title}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button loading={close.isPending} disabled={!resolution.trim()} onClick={() => close.mutate()}>{c.title}</Button>
      </>}>
      <div className="grid gap-4">
        <SelectInput label={t('common.status')} value={outcome} onChange={(e) => setOutcome(e.target.value as 'RESOLVED' | 'DISMISSED')}>
          <option value="RESOLVED">{tx('status.RESOLVED')}</option>
          <option value="DISMISSED">{tx('status.DISMISSED')}</option>
        </SelectInput>
        <TextArea label={c.resolution} rows={4} maxLength={1000} value={resolution} onChange={(e) => setResolution(e.target.value)} required />
        {close.isError && <Alert tone="error">{close.error.message}</Alert>}
      </div>
    </Modal>
  )
}

export function AdminComplaintsPage() {
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const initial = new URLSearchParams(window.location.search).get('status') as ComplaintStatus | null
  const [status, setStatus] = useState<string>(initial ?? 'OPEN')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(0)
  const [closing, setClosing] = useState<Complaint | null>(null)
  const q = useQuery({
    queryKey: ['admin', 'complaints', status, category, page],
    queryFn: () => get<Page<Complaint>>('/api/admin/complaints', { status, category, page, size: 20 }),
  })
  const c = pick({ en: { start: 'Start review', close: 'Close', reporter: 'Reported by', subject: 'About', empty: 'No reports match.', started: 'Marked as in review.' },
    hi: { start: 'जाँच शुरू करें', close: 'बंद करें', reporter: 'शिकायतकर्ता', subject: 'विषय', empty: 'कोई शिकायत नहीं मिली।', started: 'जाँच में चिह्नित।' } })
  const start = useMutation({
    mutationFn: (id: string) => post<Complaint>(`/api/admin/complaints/${id}/review`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast({ kind: 'success', title: c.started })
    },
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  return (
    <>
      <PageHeader title={t('app.adminComplaints')} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SelectInput label={t('common.status')} wrapClass="w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
          <option value="">{t('common.all')}</option>
          {['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'].map((s) => <option key={s} value={s}>{tx(`status.${s}`)}</option>)}
        </SelectInput>
        <SelectInput label={t('complaint.category')} wrapClass="w-56" value={category} onChange={(e) => { setCategory(e.target.value); setPage(0) }}>
          <option value="">{t('common.all')}</option>
          {COMPLAINT_CATEGORIES.map((x) => <option key={x} value={x}>{tx(`complaint.${x}`)}</option>)}
        </SelectInput>
      </div>
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<Flag className="size-6" />} title={c.empty} />
      ) : (
        <>
          <ul className="grid gap-4">
            {q.data.items.map((x) => (
              <Card as="li" key={x.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={x.category === 'FOOD_SAFETY' ? 'red' : 'gray'}>{tx(`complaint.${x.category}`)}</Badge>
                  <StatusBadge status={x.status} />
                  <span className="text-sm text-muted">{formatDateTime(x.createdAt, lang)}</span>
                </div>
                <p className="mt-2 text-sm">
                  <span className="text-muted">{c.reporter}: </span><Link to={`/admin/users/${x.reporterId}`} className="font-medium hover:underline">{x.reporterName}</Link>
                  {x.subjectUserId != null && <> · <span className="text-muted">{c.subject}: </span><Link to={`/admin/users/${x.subjectUserId}`} className="font-medium hover:underline">{x.subjectName}</Link></>}
                  {x.donationTitle && <> · <Link to={`/donations/${x.donationId}`} className="hover:underline">{x.donationTitle}</Link></>}
                </p>
                <p className="mt-2 text-sm whitespace-pre-line">{x.description}</p>
                {x.resolution && <Alert tone="info" className="mt-3">{x.resolution}</Alert>}
                {(x.status === 'OPEN' || x.status === 'IN_REVIEW') && (
                  <div className="mt-4 flex gap-2">
                    {x.status === 'OPEN' && <Button size="sm" variant="secondary" loading={start.isPending && start.variables === x.id} onClick={() => start.mutate(x.id)}>{c.start}</Button>}
                    <Button size="sm" onClick={() => setClosing(x)}>{c.close}</Button>
                  </div>
                )}
              </Card>
            ))}
          </ul>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
      {closing && <CloseComplaint x={closing} onClose={() => setClosing(null)} />}
    </>
  )
}

// ---------------------------------------------------------------- missions

const MISSION_STATUSES: MissionStatus[] = ['PENDING', 'ASSIGNED', 'PICKUP_STARTED', 'COLLECTED', 'DELIVERED', 'CANCELLED', 'FAILED']

export function AdminMissionsPage() {
  const { t, tx } = useI18n()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const q = useQuery({ queryKey: ['admin', 'missions', status, page], queryFn: () => get<Page<Mission>>('/api/admin/missions', { status, page, size: 20 }) })
  return (
    <>
      <PageHeader title={t('app.adminMissions')} />
      <SelectInput label={t('common.status')} wrapClass="mb-4 w-56" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
        <option value="">{t('common.all')}</option>
        {MISSION_STATUSES.map((s) => <option key={s} value={s}>{tx(`status.${s}`)}</option>)}
      </SelectInput>
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<Truck className="size-6" />} title={t('mission.empty')} />
      ) : (
        <Card className="p-3">
          <RowList>{q.data.items.map((m) => <MissionRow key={m.id} m={m} base="/admin" />)}</RowList>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </Card>
      )}
    </>
  )
}

// ---------------------------------------------------------------- audit log

export function AdminAuditPage() {
  const { t, pick, lang } = useI18n()
  const [action, setAction] = useState('')
  const [applied, setApplied] = useState('')
  const [page, setPage] = useState(0)
  const q = useQuery({ queryKey: ['admin', 'audit', applied, page], queryFn: () => get<Page<AuditEntry>>('/api/admin/audit', { action: applied, page, size: 50 }) })
  const c = pick({ en: { sub: 'Every sign-in, decision and change to accounts, listings and reports. Kept for accountability.', action: 'Action', entity: 'Record', actor: 'By', details: 'Details', when: 'When', filter: 'Filter by action, e.g. LOGIN' },
    hi: { sub: 'हर साइन-इन, निर्णय और खातों, लिस्टिंग व शिकायतों में बदलाव। जवाबदेही के लिए रखा जाता है।', action: 'कार्य', entity: 'रिकॉर्ड', actor: 'किसने', details: 'विवरण', when: 'कब', filter: 'कार्य से छाँटें, जैसे LOGIN' } })
  return (
    <>
      <PageHeader title={t('app.adminAudit')} subtitle={c.sub} />
      <form className="mb-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); setApplied(action.trim().toUpperCase()); setPage(0) }}>
        <TextInput label={c.filter} wrapClass="w-72" value={action} onChange={(e) => setAction(e.target.value)} />
        <Button type="submit" variant="secondary">{t('common.search')}</Button>
      </form>
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <Table head={[c.when, c.action, c.entity, c.actor, c.details, 'IP']} empty={q.data.items.length === 0}>
            {q.data.items.map((a) => (
              <tr key={a.id}>
                <td className={cx(td, 'whitespace-nowrap text-muted')}>{formatDateTime(a.createdAt, lang)}</td>
                <td className={td}><code className="text-xs font-semibold">{a.action}</code></td>
                <td className={cx(td, 'text-muted')}>{a.entityType}{a.entityId && <span className="block font-mono text-xs">{a.entityId.slice(0, 8)}</span>}</td>
                <td className={td}>{a.actorId ? <Link to={`/admin/users/${a.actorId}`} className="font-mono text-xs hover:underline">{a.actorId.slice(0, 8)}</Link> : '–'}</td>
                <td className={cx(td, 'max-w-sm break-words')}>{a.details}</td>
                <td className={cx(td, 'font-mono text-xs text-muted')}>{a.ipAddress}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  )
}
