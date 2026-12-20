import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, MailCheck } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Alert, Button, ButtonLink, Spinner, TextInput, fieldError } from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, post } from '../../lib/api'
import { ME_KEY, homeFor, useAuth } from '../../lib/auth'
import { AuthShell } from './LoginPage'

type Message = { message: string }

const backToSignIn = (label: string) => <Link to="/login" className="font-semibold text-brand-700 hover:underline">{label}</Link>

// ---------------------------------------------------------------- forgot password

export function ForgotPasswordPage() {
  const { t, pick } = useI18n()
  const [email, setEmail] = useState('')
  const c = pick({ en: { back: 'Back to sign in' }, hi: { back: 'साइन इन पर वापस' } })
  const send = useMutation({ mutationFn: () => post<Message>('/api/auth/forgot-password', { email: email.trim() }) })
  const err = send.error instanceof ApiError ? send.error : null
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    send.mutate()
  }
  return (
    <AuthShell title={t('auth.forgotTitle')} sub={t('auth.forgotSub')} footer={backToSignIn(c.back)}>
      {send.isSuccess ? (
        // The server answers the same whether or not the account exists, so this reveals nothing.
        <Alert tone="success" title={<span className="inline-flex items-center gap-2"><MailCheck className="size-4" />{send.data.message}</span>} />
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {send.error && !err?.fieldErrors?.email && <Alert tone="error">{err?.message ?? String(send.error)}</Alert>}
          <TextInput label={t('auth.email')} type="email" autoComplete="email" required value={email}
            onChange={(e) => setEmail(e.target.value)} error={fieldError(err?.fieldErrors, 'email')} />
          <Button type="submit" className="w-full" size="lg" loading={send.isPending} disabled={!email.trim()}>{t('auth.sendLink')}</Button>
        </form>
      )}
    </AuthShell>
  )
}

// ---------------------------------------------------------------- reset password

export function ResetPasswordPage() {
  const { t, pick } = useI18n()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const c = pick({
    en: { confirm: 'Type the new password again', mismatch: 'The two passwords do not match.', back: 'Back to sign in', newLink: 'Ask for a new link' },
    hi: { confirm: 'नया पासवर्ड फिर से लिखें', mismatch: 'दोनों पासवर्ड मेल नहीं खाते।', back: 'साइन इन पर वापस', newLink: 'नया लिंक माँगें' },
  })
  const reset = useMutation({ mutationFn: () => post<Message>('/api/auth/reset-password', { token, newPassword: password }) })
  const err = reset.error instanceof ApiError ? reset.error : null
  const mismatch = confirm.length > 0 && confirm !== password

  if (!token) {
    return (
      <AuthShell title={t('auth.resetTitle')} footer={backToSignIn(c.back)}>
        <Alert tone="error">{t('auth.missingToken')}</Alert>
        <ButtonLink to="/forgot-password" variant="secondary" className="mt-4">{c.newLink}</ButtonLink>
      </AuthShell>
    )
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!mismatch && password) reset.mutate()
  }
  return (
    <AuthShell title={t('auth.resetTitle')} footer={backToSignIn(c.back)}>
      {reset.isSuccess ? (
        <div className="space-y-4">
          <Alert tone="success">{reset.data.message}</Alert>
          <ButtonLink to="/login" className="w-full" size="lg">{t('auth.signInButton')}</ButtonLink>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {reset.error && !err?.fieldErrors?.newPassword && (
            <Alert tone="error" action={<ButtonLink to="/forgot-password" size="sm" variant="secondary">{c.newLink}</ButtonLink>}>
              {err?.message ?? String(reset.error)}
            </Alert>
          )}
          <TextInput label={t('auth.newPassword')} type="password" autoComplete="new-password" required minLength={10} maxLength={72}
            value={password} onChange={(e) => setPassword(e.target.value)} hint={t('auth.passwordHint')} error={fieldError(err?.fieldErrors, 'newPassword')} />
          <TextInput label={c.confirm} type="password" autoComplete="new-password" required maxLength={72}
            value={confirm} onChange={(e) => setConfirm(e.target.value)} error={mismatch ? c.mismatch : null} />
          <Button type="submit" className="w-full" size="lg" loading={reset.isPending} disabled={!password || confirm !== password}>{t('auth.resetButton')}</Button>
        </form>
      )}
    </AuthShell>
  )
}

// ---------------------------------------------------------------- verify email

export function VerifyEmailPage() {
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const c = pick({ en: { continue: 'Continue', signIn: 'Sign in' }, hi: { continue: 'आगे बढ़ें', signIn: 'साइन इन करें' } })
  const verify = useMutation({
    mutationFn: () => post<Message>('/api/auth/verify-email', { token }),
    // The signed-in user's emailVerified flag has changed: reload it.
    onSuccess: () => qc.invalidateQueries({ queryKey: ME_KEY }),
  })
  // Run once on arrival (StrictMode mounts twice in development; the ref keeps it to one request).
  const started = useRef(false)
  useEffect(() => {
    if (token && !started.current) {
      started.current = true
      verify.mutate()
    }
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const next = user ? homeFor(user.role) : '/login'
  return (
    <AuthShell title={t('auth.verifyTitle')}>
      {!token ? (
        <Alert tone="error">{t('auth.missingToken')}</Alert>
      ) : verify.isSuccess ? (
        <div className="space-y-5">
          <p className="flex items-center gap-2 font-medium text-brand-800"><CheckCircle2 className="size-5" />{t('auth.verifyOk')}</p>
          <ButtonLink to={next} className="w-full" size="lg">{user ? c.continue : c.signIn}</ButtonLink>
        </div>
      ) : verify.isError ? (
        <div className="space-y-4">
          <Alert tone="error">{verify.error instanceof ApiError ? verify.error.message : String(verify.error)}</Alert>
          {user && <ButtonLink to={next} variant="secondary">{c.continue}</ButtonLink>}
        </div>
      ) : (
        <div className="flex justify-center py-6" role="status"><Spinner className="size-7" /><span className="sr-only">{t('common.loading')}</span></div>
      )}
    </AuthShell>
  )
}
