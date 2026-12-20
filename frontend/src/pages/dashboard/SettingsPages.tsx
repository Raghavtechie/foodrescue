import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileText, Upload } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { LocationPicker, type LatLng } from '../../components/LocationPicker'
import {
  Alert, Badge, Button, Card, Checkbox, ChipGroup, ErrorState, PageHeader, PageSpinner, SelectInput, Spinner, StatusBadge, TextArea,
  TextInput, fieldError,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, post, put } from '../../lib/api'
import { ME_KEY, useAuth } from '../../lib/auth'
import { MAX_UPLOAD_BYTES, upload, useMyDocuments, useMyOrganization, useVolunteerProfile } from '../../lib/dashboard'
import { formatBytes, formatDate } from '../../lib/format'
import { useToast } from '../../lib/toast'
import {
  ALLERGENS, CATEGORIES, VEHICLES, WEEKDAYS, type Organization, type User, type VerificationDocument, type VolunteerProfile,
} from '../../lib/types'

function FormCard({ title, sub, children, onSubmit }: { title: string; sub?: ReactNode; children: ReactNode; onSubmit: (e: FormEvent) => void }) {
  return (
    <Card as="section" className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      <form onSubmit={onSubmit} noValidate className="mt-5 grid gap-5">{children}</form>
    </Card>
  )
}

const errOf = (e: unknown) => (e instanceof ApiError ? e : null)

// ---------------------------------------------------------------- profile

function ProfileForm({ user }: { user: User }) {
  const { t, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({ fullName: user.fullName, phone: user.phone ?? '', city: user.city ?? '' })
  const [loc, setLoc] = useState<LatLng | null>(user.latitude != null && user.longitude != null ? { lat: user.latitude, lng: user.longitude } : null)
  const save = useMutation({
    mutationFn: () => put<User>('/api/profile', {
      fullName: f.fullName.trim(), phone: f.phone.trim() || null, city: f.city.trim() || null,
      latitude: loc?.lat ?? null, longitude: loc?.lng ?? null, preferredLanguage: lang,
    }),
    onSuccess: (u) => {
      qc.setQueryData(ME_KEY, u)
      toast({ kind: 'success', title: t('common.saved') })
    },
  })
  const e = errOf(save.error)
  return (
    <FormCard title={t('app.profile')} sub={user.email} onSubmit={(ev) => { ev.preventDefault(); save.mutate() }}>
      <TextInput label={t('auth.fullName')} value={f.fullName} onChange={(ev) => setF({ ...f, fullName: ev.target.value })} maxLength={120}
        error={fieldError(e?.fieldErrors, 'fullName')} required />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextInput label={t('auth.phone')} optional type="tel" value={f.phone} onChange={(ev) => setF({ ...f, phone: ev.target.value })} error={fieldError(e?.fieldErrors, 'phone')} />
        <TextInput label={t('auth.city')} optional value={f.city} onChange={(ev) => setF({ ...f, city: ev.target.value })} maxLength={80} />
      </div>
      <LocationPicker label={t('auth.location')} hint={t('auth.locationHint')} value={loc} onChange={setLoc} />
      {save.isError && !e && <ErrorState error={save.error} />}
      {e && Object.keys(e.fieldErrors).length === 0 && <Alert tone="error">{e.message}</Alert>}
      <div><Button type="submit" loading={save.isPending}>{t('common.save')}</Button></div>
    </FormCard>
  )
}

function PasswordForm() {
  const { t, pick } = useI18n()
  const toast = useToast()
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const c = pick({ en: { confirm: 'Confirm new password', mismatch: 'The passwords do not match.', changed: 'Password changed.' },
    hi: { confirm: 'नया पासवर्ड दोबारा लिखें', mismatch: 'पासवर्ड मेल नहीं खाते।', changed: 'पासवर्ड बदल गया।' } })
  const save = useMutation({
    mutationFn: () => post('/api/auth/change-password', { currentPassword: cur, newPassword: next }),
    onSuccess: () => {
      setCur(''); setNext(''); setConfirm('')
      toast({ kind: 'success', title: c.changed })
    },
  })
  const e = errOf(save.error)
  const mismatch = confirm.length > 0 && confirm !== next
  return (
    <FormCard title={t('auth.changePassword')} onSubmit={(ev) => { ev.preventDefault(); if (!mismatch && next) save.mutate() }}>
      <TextInput label={t('auth.currentPassword')} type="password" autoComplete="current-password" value={cur} onChange={(ev) => setCur(ev.target.value)}
        error={fieldError(e?.fieldErrors, 'currentPassword')} required />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextInput label={t('auth.newPassword')} type="password" autoComplete="new-password" value={next} onChange={(ev) => setNext(ev.target.value)}
          hint={t('auth.passwordHint')} error={fieldError(e?.fieldErrors, 'newPassword')} required />
        <TextInput label={c.confirm} type="password" autoComplete="new-password" value={confirm} onChange={(ev) => setConfirm(ev.target.value)}
          error={mismatch ? c.mismatch : null} required />
      </div>
      {e && Object.keys(e.fieldErrors).length === 0 && <Alert tone="error">{e.message}</Alert>}
      <div><Button type="submit" variant="secondary" loading={save.isPending} disabled={!cur || !next || mismatch}>{t('auth.changePassword')}</Button></div>
    </FormCard>
  )
}

export function ProfilePage() {
  const { t, tx } = useI18n()
  const { user } = useAuth()
  if (!user) return null
  return (
    <>
      <PageHeader title={t('app.profile')} subtitle={<Badge>{tx(`role.${user.role}`)}</Badge>} />
      <div className="grid gap-6">
        <ProfileForm user={user} />
        <PasswordForm />
      </div>
    </>
  )
}

// ---------------------------------------------------------------- documents

function DocumentsCard({ types, intro }: { types: readonly string[]; intro: string }) {
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const { user } = useAuth()
  const docs = useMyDocuments(true)
  const [docType, setDocType] = useState(types[0])
  const c = pick({ en: { title: 'Verification documents', uploaded: 'Document uploaded. Our team will review it.', tooBig: 'The file must be 5 MB or smaller.', none: 'No documents uploaded yet.',
    choose: 'Choose file and upload', formats: 'PDF, JPEG or PNG, up to 5 MB.', needEmail: 'Confirm your email address before uploading documents.', docType: 'Document type' },
    hi: { title: 'सत्यापन दस्तावेज़', uploaded: 'दस्तावेज़ अपलोड हुआ। हमारी टीम इसकी जाँच करेगी।', tooBig: 'फ़ाइल 5 MB या उससे छोटी होनी चाहिए।', none: 'अभी कोई दस्तावेज़ अपलोड नहीं।',
      choose: 'फ़ाइल चुनें और अपलोड करें', formats: 'PDF, JPEG या PNG, 5 MB तक।', needEmail: 'दस्तावेज़ अपलोड करने से पहले अपना ईमेल पुष्ट करें।', docType: 'दस्तावेज़ का प्रकार' } })
  const send = useMutation({
    mutationFn: (file: File) => upload<VerificationDocument>('/api/verification/documents', { file, docType }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard', 'documents'] })
      toast({ kind: 'success', title: c.uploaded })
    },
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_UPLOAD_BYTES) return toast({ kind: 'error', title: c.tooBig })
    send.mutate(file)
  }
  return (
    <Card as="section" className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{c.title}</h2>
      <p className="mt-1 text-sm text-muted">{intro}</p>
      {docs.isPending ? <div className="py-4"><Spinner /></div> : docs.isError ? <ErrorState error={docs.error} /> : docs.data.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{c.none}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line/70">
          {docs.data.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <FileText className="size-4 text-brand-600" aria-hidden />
              <a href={`/api/verification/documents/${d.id}`} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{d.originalName}</a>
              <Badge>{tx(`doc.${d.docType}`)}</Badge>
              <span className="text-muted">{formatBytes(d.sizeBytes)} · {formatDate(d.uploadedAt, lang)}</span>
            </li>
          ))}
        </ul>
      )}
      {user?.emailVerified ? (
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <SelectInput label={c.docType} wrapClass="min-w-56" value={docType} onChange={(e) => setDocType(e.target.value)}>
            {types.map((d) => <option key={d} value={d}>{tx(`doc.${d}`)}</option>)}
          </SelectInput>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2">
            {send.isPending ? <Spinner className="size-4 text-white" /> : <Upload className="size-4" />}
            {c.choose}
            <input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={onFile} disabled={send.isPending} />
          </label>
          <p className="w-full text-xs text-muted">{c.formats}</p>
        </div>
      ) : <Alert tone="warning" className="mt-5">{c.needEmail}</Alert>}
    </Card>
  )
}

// ---------------------------------------------------------------- organization

function OrganizationForm({ org }: { org: Organization }) {
  const { t, tx, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const ngo = org.type === 'NGO'
  const [f, setF] = useState({
    name: org.name, registrationNumber: org.registrationNumber ?? '', fssaiLicense: org.fssaiLicense ?? '', address: org.address ?? '', city: org.city ?? '',
    description: org.description ?? '', phone: org.phone ?? '', dailyCapacityKg: org.dailyCapacityKg != null ? String(org.dailyCapacityKg) : '',
    serviceRadiusKm: String(org.serviceRadiusKm), vegOnly: org.vegOnly, beneficiariesServed: org.beneficiariesServed != null ? String(org.beneficiariesServed) : '',
  })
  const [cats, setCats] = useState<string[]>(org.acceptedCategories)
  const [allergens, setAllergens] = useState<string[]>(org.excludedAllergens)
  const [loc, setLoc] = useState<LatLng | null>(org.latitude != null && org.longitude != null ? { lat: org.latitude, lng: org.longitude } : null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const c = pick({
    en: { details: 'Organization details', identity: 'Changing the name, registration or FSSAI number of a verified organization sends it back for review.',
      description: 'About your organization', capacity: 'Food you can handle per day (kg)', radius: 'How far you can collect from (km)', vegOnly: 'We accept vegetarian food only',
      accepts: 'Food you accept (none selected means all)', excludes: 'Allergens you cannot accept', served: 'People you serve each day', matchHint: 'These settings decide which listings are matched to you.' },
    hi: { details: 'संगठन का विवरण', identity: 'सत्यापित संगठन का नाम, पंजीकरण या FSSAI नंबर बदलने पर उसकी फिर से जाँच होगी।',
      description: 'आपके संगठन के बारे में', capacity: 'प्रतिदिन संभाल सकने वाला भोजन (किलो)', radius: 'कितनी दूरी से ला सकते हैं (किमी)', vegOnly: 'हम केवल शाकाहारी भोजन लेते हैं',
      accepts: 'आप कौन सा भोजन लेते हैं (कोई न चुनें तो सभी)', excludes: 'जो एलर्जेन आप नहीं ले सकते', served: 'प्रतिदिन जितने लोगों को सेवा देते हैं', matchHint: 'इन सेटिंग्स से तय होता है कि कौन सी लिस्टिंग आपसे मेल खाती है।' },
  })
  const num = (s: string) => (s.trim() === '' ? null : Number(s))
  const save = useMutation({
    mutationFn: () => put<Organization>('/api/organizations/mine', {
      name: f.name.trim(), registrationNumber: f.registrationNumber.trim() || null, fssaiLicense: f.fssaiLicense.replace(/\s/g, '') || null,
      address: f.address.trim() || null, city: f.city.trim() || null, latitude: loc?.lat ?? null, longitude: loc?.lng ?? null,
      description: f.description.trim() || null, phone: f.phone.trim() || null, dailyCapacityKg: num(f.dailyCapacityKg),
      serviceRadiusKm: num(f.serviceRadiusKm) ?? org.serviceRadiusKm, vegOnly: f.vegOnly, acceptedCategories: cats, excludedAllergens: allergens,
      beneficiariesServed: num(f.beneficiariesServed),
    }),
    onSuccess: (o) => {
      qc.setQueryData(['dashboard', 'organization'], o)
      qc.invalidateQueries({ queryKey: ME_KEY })
      toast({ kind: 'success', title: t('common.saved') })
    },
  })
  const e = errOf(save.error)
  const fe = (n: string) => fieldError(e?.fieldErrors, n)
  return (
    <FormCard title={c.details} sub={org.verificationStatus === 'VERIFIED' ? c.identity : undefined} onSubmit={(ev) => { ev.preventDefault(); save.mutate() }}>
      <TextInput label={t('auth.orgName')} value={f.name} onChange={set('name')} maxLength={160} error={fe('name')} required />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextInput label={t('auth.regNumber')} optional value={f.registrationNumber} onChange={set('registrationNumber')} maxLength={60} error={fe('registrationNumber')} />
        {!ngo && <TextInput label={t('auth.fssai')} value={f.fssaiLicense} onChange={set('fssaiLicense')} inputMode="numeric" hint={t('auth.fssaiHint')} error={fe('fssaiLicense')} />}
        <TextInput label={t('auth.phone')} optional type="tel" value={f.phone} onChange={set('phone')} error={fe('phone')} />
      </div>
      <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
        <TextInput label={t('auth.address')} optional value={f.address} onChange={set('address')} maxLength={300} error={fe('address')} />
        <TextInput label={t('auth.city')} optional value={f.city} onChange={set('city')} maxLength={80} />
      </div>
      <LocationPicker label={t('auth.location')} hint={t('auth.locationHint')} value={loc} onChange={setLoc} />
      <TextArea label={c.description} optional value={f.description} onChange={set('description')} maxLength={1000} />
      {ngo && (
        <>
          <p className="text-sm text-muted">{c.matchHint}</p>
          <div className="grid gap-5 sm:grid-cols-3">
            <TextInput label={c.capacity} optional type="number" min="0" value={f.dailyCapacityKg} onChange={set('dailyCapacityKg')} error={fe('dailyCapacityKg')} />
            <TextInput label={c.radius} type="number" min="1" max="200" value={f.serviceRadiusKm} onChange={set('serviceRadiusKm')} error={fe('serviceRadiusKm')} />
            <TextInput label={c.served} optional type="number" min="0" value={f.beneficiariesServed} onChange={set('beneficiariesServed')} error={fe('beneficiariesServed')} />
          </div>
          <Checkbox label={c.vegOnly} checked={f.vegOnly} onChange={(ev) => setF((s) => ({ ...s, vegOnly: ev.target.checked }))} />
          <ChipGroup label={c.accepts} options={CATEGORIES} value={cats as (typeof CATEGORIES)[number][]} onChange={setCats} render={(x) => tx(`category.${x}`)} />
          <ChipGroup label={c.excludes} options={ALLERGENS} value={allergens as (typeof ALLERGENS)[number][]} onChange={setAllergens} render={(x) => tx(`allergen.${x}`)} />
        </>
      )}
      {e && Object.keys(e.fieldErrors).length === 0 && <Alert tone="error">{e.message}</Alert>}
      {save.isError && !e && <ErrorState error={save.error} />}
      <div><Button type="submit" loading={save.isPending}>{t('common.save')}</Button></div>
    </FormCard>
  )
}

export function OrganizationPage() {
  const { t, pick } = useI18n()
  const q = useMyOrganization(true)
  const c = pick({
    en: { ngoDocs: 'Upload your registration certificate (and 80G if you have it). Verified NGOs can reserve more food and assign volunteers directly.',
      bizDocs: 'Upload your FSSAI licence. Verified businesses get a badge and their listings skip manual review.' },
    hi: { ngoDocs: 'अपना पंजीकरण प्रमाणपत्र (और 80G, यदि हो) अपलोड करें। सत्यापित NGO अधिक भोजन आरक्षित कर सकते हैं और सीधे स्वयंसेवक चुन सकते हैं।',
      bizDocs: 'अपना FSSAI लाइसेंस अपलोड करें। सत्यापित व्यवसायों को बैज मिलता है और उनकी लिस्टिंग की मैन्युअल जाँच नहीं होती।' },
  })
  if (q.isPending) return <PageSpinner />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const org = q.data
  const ngo = org.type === 'NGO'
  return (
    <>
      <PageHeader title={t('app.organization')} subtitle={<span className="inline-flex items-center gap-2">{org.name}<StatusBadge status={org.verificationStatus} /></span>} />
      <div className="grid gap-6">
        <DocumentsCard types={ngo ? ['REGISTRATION_CERTIFICATE', 'TAX_EXEMPTION_80G', 'ADDRESS_PROOF', 'OTHER'] : ['FSSAI_LICENCE', 'REGISTRATION_CERTIFICATE', 'ADDRESS_PROOF', 'OTHER']}
          intro={ngo ? c.ngoDocs : c.bizDocs} />
        <OrganizationForm key={org.id} org={org} />
      </div>
    </>
  )
}

// ---------------------------------------------------------------- volunteer

function VolunteerForm({ v }: { v: VolunteerProfile }) {
  const { t, tx, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({
    vehicleType: v.vehicleType, availableFrom: v.availableFrom?.slice(0, 5) ?? '', availableTo: v.availableTo?.slice(0, 5) ?? '',
    serviceRadiusKm: String(v.serviceRadiusKm), bio: v.bio ?? '', acceptingMissions: v.acceptingMissions,
  })
  const [days, setDays] = useState<string[]>(v.availableDays)
  const c = pick({
    en: { title: 'How you can help', vehicle: 'How you travel', days: 'Days you are usually free', from: 'Free from', to: 'Free until', radius: 'How far you can travel (km)',
      bio: 'A line about you', accepting: 'Send me new pickup requests', dayNeeded: 'Choose at least one day.', timesHint: 'Leave blank if any time works.' },
    hi: { title: 'आप कैसे मदद कर सकते हैं', vehicle: 'आप कैसे आते-जाते हैं', days: 'आप आमतौर पर किन दिनों खाली हैं', from: 'कब से खाली', to: 'कब तक खाली', radius: 'कितनी दूर जा सकते हैं (किमी)',
      bio: 'अपने बारे में एक पंक्ति', accepting: 'मुझे नए पिकअप अनुरोध भेजें', dayNeeded: 'कम से कम एक दिन चुनें।', timesHint: 'अगर कोई भी समय ठीक है तो खाली छोड़ें।' },
  })
  const save = useMutation({
    mutationFn: () => put<VolunteerProfile>('/api/volunteers/me', {
      vehicleType: f.vehicleType, availableDays: days, availableFrom: f.availableFrom || null, availableTo: f.availableTo || null,
      serviceRadiusKm: Number(f.serviceRadiusKm) || 10, bio: f.bio.trim() || null, acceptingMissions: f.acceptingMissions,
    }),
    onSuccess: (next) => {
      qc.setQueryData(['dashboard', 'volunteer'], next)
      qc.invalidateQueries({ queryKey: ['missions', 'opportunities'] })
      toast({ kind: 'success', title: t('common.saved') })
    },
  })
  const e = errOf(save.error)
  return (
    <FormCard title={c.title} onSubmit={(ev) => { ev.preventDefault(); if (days.length) save.mutate() }}>
      <Checkbox label={c.accepting} checked={f.acceptingMissions} onChange={(ev) => setF((s) => ({ ...s, acceptingMissions: ev.target.checked }))} />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectInput label={c.vehicle} value={f.vehicleType} onChange={(ev) => setF((s) => ({ ...s, vehicleType: ev.target.value }))}>
          {VEHICLES.map((x) => <option key={x} value={x}>{tx(`vehicle.${x}`)}</option>)}
        </SelectInput>
        <TextInput label={c.radius} type="number" min="1" max="100" value={f.serviceRadiusKm} onChange={(ev) => setF((s) => ({ ...s, serviceRadiusKm: ev.target.value }))}
          error={fieldError(e?.fieldErrors, 'serviceRadiusKm')} />
      </div>
      <div>
        <ChipGroup label={c.days} options={WEEKDAYS} value={days as (typeof WEEKDAYS)[number][]} onChange={setDays} render={(d) => tx(`day.${d}`)} />
        {days.length === 0 && <p className="mt-1.5 text-sm text-red-600">{c.dayNeeded}</p>}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextInput label={c.from} optional type="time" value={f.availableFrom} onChange={(ev) => setF((s) => ({ ...s, availableFrom: ev.target.value }))} hint={c.timesHint} />
        <TextInput label={c.to} optional type="time" value={f.availableTo} onChange={(ev) => setF((s) => ({ ...s, availableTo: ev.target.value }))} />
      </div>
      <TextArea label={c.bio} optional maxLength={500} value={f.bio} onChange={(ev) => setF((s) => ({ ...s, bio: ev.target.value }))} />
      {e && Object.keys(e.fieldErrors).length === 0 && <Alert tone="error">{e.message}</Alert>}
      {save.isError && !e && <ErrorState error={save.error} />}
      <div><Button type="submit" loading={save.isPending} disabled={days.length === 0}>{t('common.save')}</Button></div>
    </FormCard>
  )
}

export function VolunteerProfilePage() {
  const { t, pick } = useI18n()
  const q = useVolunteerProfile(true)
  const c = pick({
    en: { docs: 'Upload an identity proof (Aadhaar with the number masked, voter ID or driving licence). We verify volunteers before sending them pickups.',
      delivered: '{n} delivered', failed: '{n} not completed' },
    hi: { docs: 'पहचान प्रमाण अपलोड करें (नंबर छिपाया हुआ आधार, वोटर आईडी या ड्राइविंग लाइसेंस)। पिकअप भेजने से पहले हम स्वयंसेवकों का सत्यापन करते हैं।',
      delivered: '{n} पहुँचाए', failed: '{n} पूरे नहीं हुए' },
  })
  if (q.isPending) return <PageSpinner />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const v = q.data
  return (
    <>
      <PageHeader title={t('app.volunteerProfile')} subtitle={
        <span className="inline-flex flex-wrap items-center gap-2">
          <StatusBadge status={v.verificationStatus} />
          <Badge tone="green">{c.delivered.replace('{n}', String(v.deliveredMissions))}</Badge>
          {v.failedMissions > 0 && <Badge>{c.failed.replace('{n}', String(v.failedMissions))}</Badge>}
        </span>
      } />
      <div className="grid gap-6">
        <VolunteerForm key={v.userId} v={v} />
        <DocumentsCard types={['ID_PROOF', 'ADDRESS_PROOF', 'OTHER']} intro={c.docs} />
      </div>
    </>
  )
}

