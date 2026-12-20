import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo } from '../../components/Logo'
import { Alert, Button, TextInput, fieldError } from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, post } from '../../lib/api'
import { homeFor, safeNext, useAuth, useSetMe } from '../../lib/auth'
import type { User } from '../../lib/types'

export function AuthShell({ title, sub, children, footer }: { title: string; sub?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="bg-canvas px-4 py-12 sm:py-20">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="rounded-card bg-white p-6 shadow-card ring-1 ring-line/70 sm:p-8">
          <h1 className="text-2xl font-bold">{title}</h1>
          {sub && <p className="mt-1.5 text-sm text-muted">{sub}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  )
}

export function LoginPage() {
  const { t } = useI18n()
  const { user } = useAuth()
  const setMe = useSetMe()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const login = useMutation({
    mutationFn: () => post<User>('/api/auth/login', { email: email.trim(), password }),
    onSuccess: (u) => {
      setMe(u)
      navigate(safeNext(params.get('next'), homeFor(u.role)), { replace: true })
    },
  })

  if (user && !login.isPending && !login.isSuccess) return <Navigate to={safeNext(params.get('next'), homeFor(user.role))} replace />

  const err = login.error instanceof ApiError ? login.error : null
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    login.mutate()
  }

  return (
    <AuthShell title={t('auth.signInTitle')} sub={t('auth.signInSub')}
      footer={<>{t('auth.noAccount')} <Link to="/register" className="font-semibold text-brand-700 hover:underline">{t('auth.createAccount')}</Link></>}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {login.error && !err?.fieldErrors?.email && <Alert tone="error">{err?.message ?? String(login.error)}</Alert>}
        <TextInput label={t('auth.email')} type="email" autoComplete="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} error={fieldError(err?.fieldErrors, 'email')} />
        <TextInput label={t('auth.password')} type="password" autoComplete="current-password" required value={password}
          onChange={(e) => setPassword(e.target.value)} error={fieldError(err?.fieldErrors, 'password')} />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-brand-700 hover:underline">{t('auth.forgot')}</Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={login.isPending}>{t('auth.signInButton')}</Button>
      </form>
    </AuthShell>
  )
}
