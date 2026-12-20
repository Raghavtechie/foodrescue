import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Bike, Building2, FileText, ShieldCheck, ShieldOff, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  Alert, Badge, Button, Card, DefinitionList, EmptyState, ErrorState, Modal, PageHeader, PageSpinner, Pagination,
  SelectInput, StatusBadge, TextArea, TextInput,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { get, post } from '../../lib/api'
import { cx, formatBytes, formatDate, formatDateTime, formatNumber } from '../../lib/format'
import { useToast } from '../../lib/toast'
import {
  ROLES, type OrganizationAdmin, type Page, type SuspendResult, type User, type UserDetail, type VerificationStatus, type VolunteerAdmin,
} from '../../lib/types'
import { Table, td } from './AdminPages'

// ---------------------------------------------------------------- verification decision

type Decision = 'VERIFIED' | 'REJECTED'

/** Verify or reject an organization or a volunteer. Rejecting needs notes (the backend enforces it too). Only a real change is offered. */
function DecisionForm({ path, current, hasDocuments, kind }: { path: string; current: VerificationStatus; hasDocuments: boolean; kind: 'org' | 'volunteer' }) {
  const { t, tx, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const choices = (['VERIFIED', 'REJECTED'] as Decision[]).filter((d) => d !== current)
  const [picked, setDecision] = useState<Decision>(choices[0])
  const decision = choices.includes(picked) ? picked : choices[0]
  const [notes, setNotes] = useState('')
  const c = pick({
    en: { title: 'Verification decision', decision: 'Decision', notes: 'Notes (sent to the person; required when rejecting)', save: 'Save decision',
      saved: 'Decision saved. The person has been told.', needNotes: 'Write a reason before rejecting.',
      noDocs: 'No verification documents uploaded yet. An organization can only be verified after it uploads at least one.' },
    hi: { title: 'सत्यापन निर्णय', decision: 'निर्णय', notes: 'नोट (व्यक्ति को भेजा जाएगा; अस्वीकार करने पर ज़रूरी)', save: 'निर्णय सहेजें',
      saved: 'निर्णय सहेजा गया। व्यक्ति को बता दिया गया।', needNotes: 'अस्वीकार करने से पहले कारण लिखें।',
      noDocs: 'अभी कोई सत्यापन दस्तावेज़ अपलोड नहीं हुआ। कम से कम एक दस्तावेज़ के बाद ही संगठन सत्यापित हो सकता है।' },
  })
  const save = useMutation({
    mutationFn: () => post(path, { decision, notes: notes.trim() || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      setNotes('')
      toast({ kind: 'success', title: c.saved })
    },
  })
  const blockedByDocs = kind === 'org' && decision === 'VERIFIED' && !hasDocuments
  return (
    <Card className="p-5">
      <h3 className="mb-3 font-semibold">{c.title}</h3>
      {kind === 'org' && !hasDocuments && <Alert tone="warning" className="mb-3">{c.noDocs}</Alert>}
      <div className="grid gap-3">
        <SelectInput label={c.decision} value={decision} onChange={(e) => setDecision(e.target.value as Decision)}>
          {choices.map((d) => <option key={d} value={d}>{tx(`status.${d}`)}</option>)}
        </SelectInput>
        <TextArea label={c.notes} rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        {save.isError && <Alert tone="error">{save.error.message}</Alert>}
        <div>
          <Button loading={save.isPending} disabled={blockedByDocs}
            onClick={() => (decision === 'REJECTED' && !notes.trim() ? toast({ kind: 'error', title: c.needNotes }) : save.mutate())}>
            {c.save}
          </Button>
          <span className="ml-3 text-sm text-muted">{t('common.status')}: <StatusBadge status={current} /></span>
        </div>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- suspend / reactivate

function SuspendModal({ u, onClose }: { u: User; onClose: () => void }) {
  const { t, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const suspending = u.status === 'ACTIVE'
  const c = pick({
    en: { suspend: 'Suspend account', reactivate: 'Reactivate account', reason: 'Reason (5 to 500 characters, kept in the audit log)',
      warn: 'They are signed out at once and cannot sign in. Open listings are withdrawn, and missions not yet started are released.',
      done: (r: SuspendResult) => `Account suspended. ${r.missionsReleased} mission(s) released, ${r.missionsUnderway} already underway.`, back: 'Account reactivated.' },
    hi: { suspend: 'खाता निलंबित करें', reactivate: 'खाता फिर सक्रिय करें', reason: 'कारण (5 से 500 अक्षर, ऑडिट लॉग में रखा जाएगा)',
      warn: 'वे तुरंत साइन आउट होंगे और साइन इन नहीं कर पाएँगे। खुली लिस्टिंग हटेंगी और शुरू न हुए मिशन छोड़ दिए जाएँगे।',
      done: (r: SuspendResult) => `खाता निलंबित। ${r.missionsReleased} मिशन छोड़े गए, ${r.missionsUnderway} पहले से चल रहे।`, back: 'खाता फिर सक्रिय।' },
  })
  const act = useMutation({
    mutationFn: () => post<SuspendResult | User>(`/api/admin/users/${u.id}/${suspending ? 'suspend' : 'reactivate'}`, { reason: reason.trim() }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      toast({ kind: 'success', title: suspending && 'missionsReleased' in r ? c.done(r) : c.back })
      onClose()
    },
  })
  const ok = reason.trim().length >= 5
  return (
    <Modal open onClose={onClose} title={suspending ? c.suspend : c.reactivate}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant={suspending ? 'danger' : 'primary'} loading={act.isPending} disabled={!ok} onClick={() => act.mutate()}>
          {suspending ? c.suspend : c.reactivate}
        </Button>
      </>}>
      <div className="grid gap-4">
        {suspending && <Alert tone="warning">{c.warn}</Alert>}
        <TextArea label={c.reason} rows={3} minLength={5} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} required />
        {act.isError && <Alert tone="error">{act.error.message}</Alert>}
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- users

export function AdminUsersPage() {
  const { t, tx, pick, lang } = useI18n()
  const [params] = useSearchParams()
  const [role, setRole] = useState('')
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const list = useQuery({
    queryKey: ['admin', 'users', role, status, q, page],
    queryFn: () => get<Page<User>>('/api/admin/users', { role, status, q, page, size: 20 }),
  })
  const c = pick({ en: { search: 'Name, email or phone', name: 'Name', role: 'Role', joined: 'Joined', email: 'Email', unconfirmed: 'Email not confirmed', empty: 'No users match.' },
    hi: { search: 'नाम, ईमेल या फ़ोन', name: 'नाम', role: 'भूमिका', joined: 'जुड़े', email: 'ईमेल', unconfirmed: 'ईमेल पुष्ट नहीं', empty: 'कोई उपयोगकर्ता नहीं मिला।' } })
  return (
    <>
      <PageHeader title={t('app.adminUsers')} />
      <form className="mb-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQ(text.trim()); setPage(0) }}>
        <TextInput label={c.search} wrapClass="w-64" value={text} onChange={(e) => setText(e.target.value)} />
        <SelectInput label={c.role} wrapClass="w-48" value={role} onChange={(e) => { setRole(e.target.value); setPage(0) }}>
          <option value="">{t('common.all')}</option>
          {ROLES.map((r) => <option key={r} value={r}>{tx(`role.${r}`)}</option>)}
        </SelectInput>
        <SelectInput label={t('common.status')} wrapClass="w-40" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
          <option value="">{t('common.all')}</option>
          <option value="ACTIVE">{tx('status.ACTIVE')}</option>
          <option value="SUSPENDED">{tx('status.SUSPENDED')}</option>
        </SelectInput>
        <Button type="submit" variant="secondary">{t('common.search')}</Button>
      </form>
      {list.isPending ? <PageSpinner /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.data.items.length === 0 ? (
        <EmptyState icon={<Users className="size-6" />} title={c.empty} />
      ) : (
        <>
          <Table head={[c.name, c.email, c.role, t('common.status'), c.joined]}>
            {list.data.items.map((u) => (
              <tr key={u.id}>
                <td className={td}>
                  <Link to={`/admin/users/${u.id}`} className="font-medium hover:underline">{u.fullName}</Link>
                  {u.organization && <span className="block text-xs text-muted">{u.organization.name}</span>}
                </td>
                <td className={td}>{u.email}{!u.emailVerified && <span className="block text-xs text-amber-700">{c.unconfirmed}</span>}</td>
                <td className={td}>{tx(`role.${u.role}`)}</td>
                <td className={td}><StatusBadge status={u.status} /></td>
                <td className={cx(td, 'whitespace-nowrap text-muted')}>{formatDate(u.createdAt, lang)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} totalPages={list.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  )
}

export function AdminUserDetailPage() {
  const { id = '' } = useParams()
  const { t, tx, pick, lang } = useI18n()
  const [suspending, setSuspending] = useState(false)
  const q = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => get<UserDetail>(`/api/admin/users/${id}`) })
  const c = pick({
    en: { back: 'All users', account: 'Account', org: 'Organization', volunteer: 'Volunteer profile', docs: 'Verification documents', noDocs: 'No documents uploaded.',
      history: 'Verification history', noHistory: 'No decisions yet.', email: 'Email', phone: 'Phone', city: 'City', joined: 'Joined', confirmed: 'Email confirmed',
      yes: 'Yes', no: 'No', rating: 'Rating', complaints: 'Open reports about this person', reg: 'Registration number', fssai: 'FSSAI licence', address: 'Address',
      capacity: 'Daily capacity (kg)', radius: 'Service radius (km)', beneficiaries: 'People served', vegOnly: 'Vegetarian only', vehicle: 'Vehicle', accepting: 'Accepting missions',
      suspend: 'Suspend', reactivate: 'Reactivate', by: 'by' },
    hi: { back: 'सभी उपयोगकर्ता', account: 'खाता', org: 'संगठन', volunteer: 'स्वयंसेवक प्रोफ़ाइल', docs: 'सत्यापन दस्तावेज़', noDocs: 'कोई दस्तावेज़ नहीं।',
      history: 'सत्यापन इतिहास', noHistory: 'अभी कोई निर्णय नहीं।', email: 'ईमेल', phone: 'फ़ोन', city: 'शहर', joined: 'जुड़े', confirmed: 'ईमेल पुष्ट',
      yes: 'हाँ', no: 'नहीं', rating: 'रेटिंग', complaints: 'इस व्यक्ति पर खुली शिकायतें', reg: 'पंजीकरण संख्या', fssai: 'FSSAI लाइसेंस', address: 'पता',
      capacity: 'दैनिक क्षमता (kg)', radius: 'सेवा दायरा (km)', beneficiaries: 'सेवा पाए लोग', vegOnly: 'केवल शाकाहारी', vehicle: 'वाहन', accepting: 'मिशन स्वीकार कर रहे',
      suspend: 'निलंबित करें', reactivate: 'फिर सक्रिय करें', by: 'द्वारा' },
  })
  if (q.isPending) return <PageSpinner />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const { user: u, organization: o, volunteer: v, documents, verificationHistory, rating } = q.data
  return (
    <>
      <Link to="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" />{c.back}</Link>
      <PageHeader title={u.fullName} subtitle={tx(`role.${u.role}`)}
        actions={u.role !== 'ADMIN' && (
          <Button variant={u.status === 'ACTIVE' ? 'danger' : 'primary'} onClick={() => setSuspending(true)}>
            {u.status === 'ACTIVE' ? <><ShieldOff className="size-4" />{c.suspend}</> : <><ShieldCheck className="size-4" />{c.reactivate}</>}
          </Button>
        )} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-6">
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">{c.account}</h2>
            <DefinitionList items={[
              { label: t('common.status'), value: <StatusBadge status={u.status} /> },
              { label: c.email, value: u.email },
              { label: c.confirmed, value: u.emailVerified ? c.yes : c.no },
              { label: c.phone, value: u.phone },
              { label: c.city, value: u.city },
              { label: c.joined, value: formatDate(u.createdAt, lang) },
              { label: c.rating, value: rating && rating.average != null ? `${formatNumber(rating.average, lang, 1)} ★ (${rating.count})` : null },
              { label: c.complaints, value: q.data.openComplaintsAboutUser > 0 ? <Badge tone="red">{q.data.openComplaintsAboutUser}</Badge> : '0' },
            ]} />
          </Card>
          {o && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">{c.org}: {o.name}</h2>
              <DefinitionList items={[
                { label: t('common.status'), value: <StatusBadge status={o.verificationStatus} /> },
                { label: c.reg, value: o.registrationNumber },
                { label: c.fssai, value: o.fssaiLicense },
                { label: c.address, value: [o.address, o.city].filter(Boolean).join(', ') },
                { label: c.phone, value: o.phone },
                { label: c.capacity, value: o.dailyCapacityKg != null ? formatNumber(o.dailyCapacityKg, lang) : null },
                { label: c.radius, value: formatNumber(o.serviceRadiusKm, lang) },
                { label: c.beneficiaries, value: o.beneficiariesServed != null ? formatNumber(o.beneficiariesServed, lang) : null },
                { label: c.vegOnly, value: o.type === 'NGO' ? (o.vegOnly ? c.yes : c.no) : null },
              ]} />
              {o.description && <p className="mt-3 text-sm">{o.description}</p>}
            </Card>
          )}
          {v && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">{c.volunteer}</h2>
              <DefinitionList items={[
                { label: t('common.status'), value: <StatusBadge status={v.verificationStatus} /> },
                { label: c.vehicle, value: tx(`vehicle.${v.vehicleType}`) },
                { label: c.radius, value: formatNumber(v.serviceRadiusKm, lang) },
                { label: c.accepting, value: v.acceptingMissions ? c.yes : c.no },
              ]} />
            </Card>
          )}
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">{c.docs}</h2>
            {documents.length === 0 ? <p className="text-sm text-muted">{c.noDocs}</p> : (
              <ul className="grid gap-2">
                {documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <FileText className="size-4 text-muted" />
                    <Badge>{tx(`doc.${d.docType}`)}</Badge>
                    {d.downloadUrl ? <a href={d.downloadUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 hover:underline">{d.originalName}</a> : d.originalName}
                    <span className="text-muted">{formatBytes(d.sizeBytes)} · {formatDateTime(d.uploadedAt, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">{c.history}</h2>
            {verificationHistory.length === 0 ? <p className="text-sm text-muted">{c.noHistory}</p> : (
              <ol className="grid gap-3 text-sm">
                {verificationHistory.map((h, i) => (
                  <li key={i} className="border-l-2 border-line pl-3">
                    <StatusBadge status={h.decision} /> <span className="text-muted">{formatDateTime(h.createdAt, lang)}</span>
                    {h.reviewerId && <> · {c.by} <Link to={`/admin/users/${h.reviewerId}`} className="font-mono text-xs hover:underline">{h.reviewerId.slice(0, 8)}</Link></>}
                    {h.notes && <p className="mt-1">{h.notes}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
        <div className="grid content-start gap-6">
          {o && <DecisionForm path={`/api/admin/organizations/${o.id}/verification`} current={o.verificationStatus} hasDocuments={documents.length > 0} kind="org" />}
          {v && <DecisionForm path={`/api/admin/volunteers/${u.id}/verification`} current={v.verificationStatus} hasDocuments={documents.length > 0} kind="volunteer" />}
        </div>
      </div>
      {suspending && <SuspendModal u={u} onClose={() => setSuspending(false)} />}
    </>
  )
}

// ---------------------------------------------------------------- organizations and volunteers

function VerificationFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t, tx } = useI18n()
  return (
    <SelectInput label={t('common.status')} wrapClass="w-44" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('common.all')}</option>
      {['PENDING', 'VERIFIED', 'REJECTED'].map((s) => <option key={s} value={s}>{tx(`status.${s}`)}</option>)}
    </SelectInput>
  )
}

export function AdminOrganizationsPage() {
  const { t, pick, lang } = useI18n()
  const [type, setType] = useState('')
  const [status, setStatus] = useState('PENDING')
  const [page, setPage] = useState(0)
  const q = useQuery({
    queryKey: ['admin', 'organizations', type, status, page],
    queryFn: () => get<Page<OrganizationAdmin>>('/api/admin/organizations', { type, status, page, size: 20 }),
  })
  const c = pick({ en: { sub: 'Open an organization to see its documents and record a decision.', type: 'Type', ngo: 'NGO', business: 'Business', name: 'Name', owner: 'Owner', city: 'City', joined: 'Joined', empty: 'No organizations match.' },
    hi: { sub: 'दस्तावेज़ देखने और निर्णय दर्ज करने के लिए संगठन खोलें।', type: 'प्रकार', ngo: 'NGO', business: 'व्यवसाय', name: 'नाम', owner: 'स्वामी', city: 'शहर', joined: 'जुड़े', empty: 'कोई संगठन नहीं मिला।' } })
  return (
    <>
      <PageHeader title={t('app.adminOrgs')} subtitle={c.sub} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SelectInput label={c.type} wrapClass="w-40" value={type} onChange={(e) => { setType(e.target.value); setPage(0) }}>
          <option value="">{t('common.all')}</option>
          <option value="NGO">{c.ngo}</option>
          <option value="BUSINESS">{c.business}</option>
        </SelectInput>
        <VerificationFilter value={status} onChange={(v) => { setStatus(v); setPage(0) }} />
      </div>
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<Building2 className="size-6" />} title={c.empty} />
      ) : (
        <>
          <Table head={[c.name, c.type, c.city, c.owner, t('common.status'), c.joined]}>
            {q.data.items.map(({ organization: o, ownerId, ownerName, ownerEmail }) => (
              <tr key={o.id}>
                <td className={td}><Link to={`/admin/users/${ownerId}`} className="font-medium hover:underline">{o.name}</Link></td>
                <td className={td}>{o.type === 'NGO' ? c.ngo : c.business}</td>
                <td className={td}>{o.city ?? '–'}</td>
                <td className={td}>{ownerName}<span className="block text-xs text-muted">{ownerEmail}</span></td>
                <td className={td}><StatusBadge status={o.verificationStatus} /></td>
                <td className={cx(td, 'whitespace-nowrap text-muted')}>{formatDate(o.createdAt, lang)}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  )
}

export function AdminVolunteersPage() {
  const { t, tx, pick, lang } = useI18n()
  const [status, setStatus] = useState('PENDING')
  const [page, setPage] = useState(0)
  const q = useQuery({
    queryKey: ['admin', 'volunteers', status, page],
    queryFn: () => get<Page<VolunteerAdmin>>('/api/admin/volunteers', { status, page, size: 20 }),
  })
  const c = pick({ en: { sub: 'Open a volunteer to see their documents and record a decision.', name: 'Name', city: 'City', vehicle: 'Vehicle', radius: 'Radius', account: 'Account', empty: 'No volunteers match.' },
    hi: { sub: 'दस्तावेज़ देखने और निर्णय दर्ज करने के लिए स्वयंसेवक खोलें।', name: 'नाम', city: 'शहर', vehicle: 'वाहन', radius: 'दायरा', account: 'खाता', empty: 'कोई स्वयंसेवक नहीं मिला।' } })
  return (
    <>
      <PageHeader title={t('app.adminVolunteers')} subtitle={c.sub} />
      <div className="mb-4"><VerificationFilter value={status} onChange={(v) => { setStatus(v); setPage(0) }} /></div>
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<Bike className="size-6" />} title={c.empty} />
      ) : (
        <>
          <Table head={[c.name, c.city, c.vehicle, c.radius, t('common.status'), c.account]}>
            {q.data.items.map((v) => (
              <tr key={v.userId}>
                <td className={td}><Link to={`/admin/users/${v.userId}`} className="font-medium hover:underline">{v.fullName}</Link><span className="block text-xs text-muted">{v.email}</span></td>
                <td className={td}>{v.city ?? '–'}</td>
                <td className={td}>{tx(`vehicle.${v.vehicleType}`)}</td>
                <td className={cx(td, 'whitespace-nowrap')}>{formatNumber(v.serviceRadiusKm, lang)} km</td>
                <td className={td}><StatusBadge status={v.verificationStatus} /></td>
                <td className={td}><StatusBadge status={v.userStatus} /></td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  )
}
