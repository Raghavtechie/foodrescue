import { useMutation } from '@tanstack/react-query'
import { Bike, Building2, HandHeart, Home, MailCheck, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { LocationPicker, type LatLng } from '../../components/LocationPicker'
import { Alert, Button, Checkbox, TextInput, fieldError } from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, post } from '../../lib/api'
import { homeFor, useAuth, useSetMe } from '../../lib/auth'
import type { Role, User } from '../../lib/types'
import { AuthShell } from './LoginPage'

type SignupRole = Exclude<Role, 'ADMIN'>
const ROLE_OPTIONS: { role: SignupRole; icon: typeof Home }[] = [
  { role: 'BUSINESS_DONOR', icon: Building2 },
  { role: 'INDIVIDUAL_DONOR', icon: HandHeart },
  { role: 'NGO', icon: Users },
  { role: 'RECIPIENT', icon: Home },
  { role: 'VOLUNTEER', icon: Bike },
]
const isSignupRole = (r: string | null): r is SignupRole => ROLE_OPTIONS.some((o) => o.role === r)

type RegisterResponse = { user: User; devVerificationUrl?: string | null }

export function RegisterPage() {
  const { t, tx, pick } = useI18n()
  const { user } = useAuth()
  const setMe = useSetMe()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initial = params.get('role')
  const [role, setRole] = useState<SignupRole | null>(isSignupRole(initial) ? initial : null)
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phone: '', city: '', organizationName: '', registrationNumber: '', fssaiLicense: '', address: '' })
  const [loc, setLoc] = useState<LatLng | null>(null)
  const [accept, setAccept] = useState(false)
  const [done, setDone] = useState<RegisterResponse | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const isOrg = role === 'NGO' || role === 'BUSINESS_DONOR'

  const c = pick({
    en: { choose: 'Continue', change: 'Change', orgHint: 'As registered, shown to donors and on the map.', regHint: 'Trust, society, Section 8 or company number, if you have one.',
      doneTitle: 'Check your email', doneBody: 'We sent a confirmation link to {email}. Open it to start listing or reserving food. You can explore your dashboard meanwhile.',
      goDash: 'Go to my dashboard', terms: 'Terms of use', privacy: 'Privacy policy', accept: 'I accept the {terms} and the {privacy}.' },
    hi: { choose: 'आगे बढ़ें', change: 'बदलें', orgHint: 'पंजीकृत नाम, जो दाताओं और नक्शे पर दिखेगा।', regHint: 'ट्रस्ट, सोसाइटी, सेक्शन 8 या कंपनी नंबर, यदि हो।',
      doneTitle: 'अपना ईमेल देखें', doneBody: 'हमने {email} पर पुष्टि लिंक भेजा है। भोजन लिस्ट या आरक्षित करने के लिए उसे खोलें। तब तक आप अपना डैशबोर्ड देख सकते हैं।',
      goDash: 'मेरे डैशबोर्ड पर जाएँ', terms: 'उपयोग की शर्तें', privacy: 'गोपनीयता नीति', accept: 'मैं {terms} और {privacy} स्वीकार करता/करती हूँ।' },
  })

  const register = useMutation({
    mutationFn: () => post<RegisterResponse>('/api/auth/register', {
      role,
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
      phone: form.phone.trim() || null,
      city: form.city.trim() || null,
      latitude: loc?.lat ?? null,
      longitude: loc?.lng ?? null,
      organizationName: isOrg ? form.organizationName.trim() || null : null,
      registrationNumber: isOrg ? form.registrationNumber.trim() || null : null,
      fssaiLicense: role === 'BUSINESS_DONOR' ? form.fssaiLicense.replace(/\s/g, '') || null : null,
      address: isOrg ? form.address.trim() || null : null,
      acceptTerms: accept,
    }),
    onSuccess: (res) => {
      setMe(res.user)
      setDone(res)
    },
  })

  if (done) {
    return (
      <AuthShell title={c.doneTitle}>
        <div className="space-y-5">
          <span className="inline-flex rounded-2xl bg-brand-50 p-3 text-brand-700"><MailCheck className="size-7" /></span>
          <p className="text-muted">{c.doneBody.replace('{email}', done.user.email)}</p>
          {done.devVerificationUrl && (
            <Alert tone="info"><a href={done.devVerificationUrl} className="font-semibold underline">{t('auth.devLink')}</a></Alert>
          )}
          <Button className="w-full" size="lg" onClick={() => navigate(homeFor(done.user.role), { replace: true })}>{c.goDash}</Button>
        </div>
      </AuthShell>
    )
  }
  if (user && !register.isPending) return <Navigate to={homeFor(user.role)} replace />

  const err = register.error instanceof ApiError ? register.error : null
  const fe = (k: string) => fieldError(err?.fieldErrors, k)
  const footer = <>{t('auth.haveAccount')} <Link to="/login" className="font-semibold text-brand-700 hover:underline">{t('nav.signIn')}</Link></>

  // Step 1: choose a role
  if (!role) {
    return (
      <AuthShell title={t('auth.registerTitle')} sub={t('auth.registerSub')} footer={footer}>
        <fieldset>
          <legend className="mb-3 text-sm font-medium">{t('auth.iAm')}</legend>
          <div className="grid gap-2.5">
            {ROLE_OPTIONS.map(({ role: r, icon: Icon }) => (
              <button key={r} type="button" onClick={() => setRole(r)}
                className="flex items-start gap-3 rounded-2xl p-4 text-left ring-1 ring-line transition hover:bg-brand-50 hover:ring-brand-200">
                <span className="rounded-xl bg-brand-50 p-2 text-brand-700"><Icon className="size-5" /></span>
                <span><span className="block font-semibold">{tx(`role.${r}`)}</span><span className="text-sm text-muted">{tx(`roleDesc.${r}`)}</span></span>
              </button>
            ))}
          </div>
        </fieldset>
      </AuthShell>
    )
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    register.mutate()
  }
  const generalError = register.error && (!err || Object.keys(err.fieldErrors).length === 0)
  const RoleIcon = ROLE_OPTIONS.find((o) => o.role === role)?.icon ?? Users
  const [beforeTerms, rest] = c.accept.split('{terms}')
  const [between, afterPrivacy] = (rest ?? '').split('{privacy}')

  return (
    <AuthShell title={t('auth.registerTitle')} footer={footer}>
      <div className="mb-6 flex items-center gap-3 rounded-2xl bg-canvas p-3">
        <span className="rounded-xl bg-white p-2 text-brand-700 shadow-sm"><RoleIcon className="size-5" /></span>
        <span className="flex-1 font-semibold">{tx(`role.${role}`)}</span>
        <Button variant="ghost" size="sm" onClick={() => { setRole(null); register.reset() }}>{c.change}</Button>
      </div>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {generalError && <Alert tone="error">{err?.message ?? String(register.error)}</Alert>}
        {isOrg && (
          <TextInput label={t('auth.orgName')} required maxLength={160} value={form.organizationName} onChange={set('organizationName')}
            hint={c.orgHint} error={fe('organizationName')} />
        )}
        <TextInput label={t('auth.fullName')} autoComplete="name" required maxLength={120} value={form.fullName} onChange={set('fullName')} error={fe('fullName')} />
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={set('email')} error={fe('email')} />
        <TextInput label={t('auth.password')} type="password" autoComplete="new-password" required minLength={10} maxLength={72} value={form.password}
          onChange={set('password')} hint={t('auth.passwordHint')} error={fe('password')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label={t('auth.phone')} type="tel" autoComplete="tel" inputMode="tel" optional maxLength={20}
            value={form.phone} onChange={set('phone')} error={fe('phone')} placeholder="+91 98765 43210" />
          <TextInput label={t('auth.city')} autoComplete="address-level2" maxLength={80} value={form.city} onChange={set('city')} error={fe('city')} />
        </div>
        {role === 'BUSINESS_DONOR' && (
          <TextInput label={t('auth.fssai')} required inputMode="numeric" maxLength={17} value={form.fssaiLicense} onChange={set('fssaiLicense')}
            hint={t('auth.fssaiHint')} error={fe('fssaiLicense')} />
        )}
        {isOrg && (
          <>
            <TextInput label={t('auth.regNumber')} optional maxLength={60} value={form.registrationNumber} onChange={set('registrationNumber')} hint={c.regHint} error={fe('registrationNumber')} />
            <TextInput label={t('auth.address')} autoComplete="street-address" maxLength={300} value={form.address} onChange={set('address')} error={fe('address')} />
          </>
        )}
        <LocationPicker label={t('auth.location')} hint={t('auth.locationHint')} value={loc} onChange={setLoc} error={fe('latitude') ?? fe('longitude')} />
        <Checkbox checked={accept} onChange={(e) => setAccept(e.target.checked)} error={fe('acceptTerms')}
          label={<>{beforeTerms}<Link to="/terms" target="_blank" className="font-semibold text-brand-700 underline">{c.terms}</Link>{between}<Link to="/privacy" target="_blank" className="font-semibold text-brand-700 underline">{c.privacy}</Link>{afterPrivacy}</>} />
        <Button type="submit" className="w-full" size="lg" loading={register.isPending} disabled={!accept}>{t('auth.registerButton')}</Button>
      </form>
    </AuthShell>
  )
}
