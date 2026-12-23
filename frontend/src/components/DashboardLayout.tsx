import { useMutation } from '@tanstack/react-query'
import {
  BarChart3, Bell, Bike, Building2, ClipboardList, Flag, Inbox, LayoutDashboard, LogOut, MapPinned, Package, ScrollText, Search, Truck,
  UserRound, Users, type LucideIcon,
} from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useI18n, type MessageKey } from '../i18n'
import { post } from '../lib/api'
import { homeFor, useAuth, useSignOut } from '../lib/auth'
import { cx } from '../lib/format'
import { useUnreadCount } from '../lib/notifications'
import { useToast } from '../lib/toast'
import { isDonor, isOrgRole, isRequester, type Role } from '../lib/types'
import { DemoBanner } from './DemoBanner'
import { Logo } from './Logo'
import { LanguageSwitch, SkipLink } from './PublicLayout'
import { Alert, Avatar, Badge, Button } from './ui'

type NavItem = { to: string; key: MessageKey; icon: LucideIcon; end?: boolean }

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', key: 'app.adminQueues', icon: Inbox, end: true },
  { to: '/admin/listings', key: 'app.adminListings', icon: Package },
  { to: '/admin/organizations', key: 'app.adminOrgs', icon: Building2 },
  { to: '/admin/volunteers', key: 'app.adminVolunteers', icon: Bike },
  { to: '/admin/users', key: 'app.adminUsers', icon: Users },
  { to: '/admin/complaints', key: 'app.adminComplaints', icon: Flag },
  { to: '/admin/missions', key: 'app.adminMissions', icon: Truck },
  { to: '/admin/analytics', key: 'app.adminAnalytics', icon: BarChart3 },
  { to: '/admin/audit', key: 'app.adminAudit', icon: ScrollText },
  { to: '/admin/notifications', key: 'app.notifications', icon: Bell },
  { to: '/admin/profile', key: 'app.profile', icon: UserRound },
]

function navFor(role: Role): NavItem[] {
  if (role === 'ADMIN') return ADMIN_NAV
  const items: NavItem[] = [{ to: '/dashboard', key: 'app.overview', icon: LayoutDashboard, end: true }]
  if (isDonor(role)) items.push({ to: '/dashboard/donations', key: 'app.myListings', icon: Package })
  if (isRequester(role)) {
    items.push(
      { to: '/donations', key: 'nav.findFood', icon: Search },
      { to: '/dashboard/reservations', key: 'app.reservations', icon: ClipboardList },
      { to: '/dashboard/missions', key: 'app.missions', icon: Truck },
    )
  }
  if (role === 'VOLUNTEER') {
    items.push(
      { to: '/dashboard/opportunities', key: 'app.opportunities', icon: MapPinned },
      { to: '/dashboard/missions', key: 'app.missions', icon: Truck },
      { to: '/dashboard/volunteer', key: 'app.volunteerProfile', icon: Bike },
    )
  }
  if (isOrgRole(role)) items.push({ to: '/dashboard/organization', key: 'app.organization', icon: Building2 })
  items.push(
    { to: '/dashboard/notifications', key: 'app.notifications', icon: Bell },
    { to: '/dashboard/complaints', key: 'app.complaints', icon: Flag },
    { to: '/dashboard/profile', key: 'app.profile', icon: UserRound },
  )
  return items
}

/** In development the backend returns the confirmation link; keep only its path so the toast can open it in-app. */
function devLinkPath(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url, window.location.origin)
    return u.pathname + u.search
  } catch {
    return null
  }
}

function EmailBanner() {
  const { t, pick } = useI18n()
  const toast = useToast()
  const c = pick({ en: { sent: 'Confirmation email sent.' }, hi: { sent: 'पुष्टि ईमेल भेज दिया गया।' } })
  const resend = useMutation({
    mutationFn: () => post<{ message?: string; devVerificationUrl?: string | null }>('/api/auth/resend-verification'),
    onSuccess: (r) => toast({ kind: 'success', title: c.sent, body: r.message, link: devLinkPath(r.devVerificationUrl) }),
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  return (
    <Alert tone="warning" className="mb-6" title={t('auth.verifyBanner')}
      action={<Button size="sm" variant="secondary" loading={resend.isPending} onClick={() => resend.mutate()}>{t('auth.resend')}</Button>} />
  )
}

export function DashboardLayout() {
  const { t, tx } = useI18n()
  const { user } = useAuth()
  const unread = useUnreadCount(!!user)
  const signOut = useSignOut()
  const navigate = useNavigate()
  const toast = useToast()
  if (!user) return null // RequireAuth wraps this layout

  const items = navFor(user.role)
  const org = user.organization
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cx('flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
      isActive ? 'bg-turmeric-300 text-plum-950' : 'text-muted hover:bg-canvas hover:text-ink')

  const doSignOut = () =>
    signOut.mutate(undefined, {
      onSettled: () => {
        navigate('/')
        toast({ kind: 'notice', title: t('auth.signedOut') })
      },
    })

  return (
    <div className="flex min-h-dvh flex-col bg-canvas/50">
      <SkipLink />
      <DemoBanner showCta={false} />
      <header className="sticky top-0 z-[1100] border-b border-line/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label={t('app.backToSite')} className="shrink-0"><Logo /></Link>
          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitch className="hidden sm:inline-flex" />
            <Link to={`${homeFor(user.role)}/notifications`} className="relative rounded-full p-2 text-muted hover:bg-canvas hover:text-ink" aria-label={t('app.notifications')}>
              <Bell className="size-5" />
              {!!unread.data && (
                <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-4 font-bold text-white">
                  {unread.data > 9 ? '9+' : unread.data}
                </span>
              )}
            </Link>
            <div className="hidden items-center gap-2 md:flex">
              <Avatar name={user.fullName} />
              <div className="text-sm leading-tight">
                <p className="font-semibold">{user.fullName}</p>
                <p className="text-xs text-muted">{tx(`role.${user.role}`)}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={doSignOut} loading={signOut.isPending} aria-label={t('nav.signOut')}>
              <LogOut className="size-4" /><span className="hidden sm:inline">{t('nav.signOut')}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8 lg:py-8">
        <nav aria-label={t('nav.dashboard')} className="lg:w-56 lg:shrink-0">
          <ul className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:sticky lg:top-24 lg:flex-col lg:overflow-visible">
            {items.map((n) => (
              <li key={n.to + n.key}>
                <NavLink to={n.to} end={n.end} className={linkClass}>
                  <n.icon className="size-4.5 shrink-0" aria-hidden />
                  {t(n.key)}
                  {n.to.endsWith('/notifications') && !!unread.data && <Badge tone="red" className="ml-auto">{unread.data}</Badge>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1">
          {!user.emailVerified && <EmailBanner />}
          {org && org.verificationStatus !== 'VERIFIED' && (
            <Alert tone={org.verificationStatus === 'REJECTED' ? 'error' : 'info'} className="mb-6" title={tx(`status.${org.verificationStatus}`)}
              action={<Link to="/dashboard/organization" className="text-sm font-semibold underline">{t('app.verification')}</Link>}>
              {t('dash.verifyPrompt')}
            </Alert>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
