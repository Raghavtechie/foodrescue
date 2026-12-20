import { Bell, LayoutDashboard, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useI18n, type MessageKey } from '../i18n'
import { homeFor, useAuth } from '../lib/auth'
import { cx } from '../lib/format'
import { useUnreadCount } from '../lib/notifications'
import { DemoBanner } from './DemoBanner'
import { Logo } from './Logo'
import { ButtonLink } from './ui'

const mainNav: { to: string; key: MessageKey }[] = [
  { to: '/donations', key: 'nav.findFood' },
  { to: '/map', key: 'nav.map' },
  { to: '/how-it-works', key: 'nav.howItWorks' },
  { to: '/impact', key: 'nav.impact' },
  { to: '/about', key: 'nav.about' },
]

export function LanguageSwitch({ className, dark }: { className?: string; dark?: boolean }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div role="group" aria-label={t('nav.language')} className={cx('inline-flex rounded-full p-0.5 text-xs font-semibold ring-1', dark ? 'ring-white/20' : 'ring-line', className)}>
      {(['en', 'hi'] as const).map((l) => (
        <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} lang={l}
          className={cx('rounded-full px-2.5 py-1 transition-colors',
            lang === l ? (dark ? 'bg-white text-brand-900' : 'bg-brand-700 text-white') : dark ? 'text-brand-100 hover:text-white' : 'text-muted hover:text-ink')}>
          {l === 'en' ? 'EN' : 'हिं'}
        </button>
      ))}
    </div>
  )
}

function Header() {
  const { t } = useI18n()
  const { user } = useAuth()
  const unread = useUnreadCount(!!user)
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.pathname])

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cx('rounded-full px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-brand-50 text-brand-800' : 'text-muted hover:text-ink')

  return (
    <header className="sticky top-0 z-[1100] border-b border-line/70 bg-white/90 backdrop-blur-md supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="FoodRescue home" className="shrink-0"><Logo /></Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
          {mainNav.map((n) => <NavLink key={n.to} to={n.to} className={linkClass}>{t(n.key)}</NavLink>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitch className="hidden sm:inline-flex" />
          {user ? (
            <>
              <Link to={`${homeFor(user.role)}/notifications`} className="relative rounded-full p-2 text-muted hover:bg-canvas hover:text-ink" aria-label={t('app.notifications')}>
                <Bell className="size-5" />
                {!!unread.data && <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-4 font-bold text-white">{unread.data > 9 ? '9+' : unread.data}</span>}
              </Link>
              <ButtonLink to={homeFor(user.role)} size="sm" className="hidden sm:inline-flex"><LayoutDashboard className="size-4" />{t('nav.dashboard')}</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">{t('nav.signIn')}</ButtonLink>
              <ButtonLink to="/register" size="sm" className="hidden sm:inline-flex">{t('nav.join')}</ButtonLink>
            </>
          )}
          <button type="button" className="rounded-full p-2 text-ink hover:bg-canvas lg:hidden" aria-expanded={open} aria-controls="mobile-nav"
            aria-label={open ? t('nav.close') : t('nav.menu')} onClick={() => setOpen((o) => !o)}>
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="animate-fade-in border-t border-line bg-white px-4 pt-2 pb-5 lg:hidden" aria-label="Main">
          <ul className="grid gap-1">
            {[...mainNav, { to: '/donors', key: 'nav.donors' as const }, { to: '/ngos', key: 'nav.ngos' as const }, { to: '/volunteer', key: 'nav.volunteer' as const }, { to: '/faq', key: 'nav.faq' as const }].map((n) => (
              <li key={n.to}><NavLink to={n.to} className={({ isActive }) => cx('block rounded-xl px-3 py-2.5 font-medium', isActive ? 'bg-brand-50 text-brand-800' : 'text-ink hover:bg-canvas')}>{t(n.key)}</NavLink></li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <LanguageSwitch />
            {user ? (
              <ButtonLink to={homeFor(user.role)} size="sm">{t('nav.dashboard')}</ButtonLink>
            ) : (
              <>
                <ButtonLink to="/login" variant="secondary" size="sm">{t('nav.signIn')}</ButtonLink>
                <ButtonLink to="/register" size="sm">{t('nav.join')}</ButtonLink>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}

function Footer() {
  const { t } = useI18n()
  const cols: { title: MessageKey; links: { to: string; key: MessageKey }[] }[] = [
    { title: 'footer.platform', links: [
      { to: '/donations', key: 'nav.findFood' }, { to: '/map', key: 'nav.map' }, { to: '/how-it-works', key: 'nav.howItWorks' }, { to: '/food-safety', key: 'nav.foodSafety' },
    ] },
    { title: 'nav.join', links: [
      { to: '/donors', key: 'nav.donors' }, { to: '/ngos', key: 'nav.ngos' }, { to: '/volunteer', key: 'nav.volunteer' }, { to: '/register', key: 'auth.createAccount' },
    ] },
    { title: 'footer.organization', links: [
      { to: '/about', key: 'nav.about' }, { to: '/impact', key: 'nav.impact' }, { to: '/faq', key: 'nav.faq' }, { to: '/contact', key: 'nav.contact' },
    ] },
    { title: 'footer.legal', links: [{ to: '/terms', key: 'nav.terms' }, { to: '/privacy', key: 'nav.privacy' }] },
  ]
  return (
    <footer className="bg-brand-950 text-brand-100">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm text-brand-200">{t('footer.about')}</p>
            <LanguageSwitch dark className="mt-5" />
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <h2 className="text-sm font-semibold text-white">{t(c.title)}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {c.links.map((l) => <li key={l.to}><Link to={l.to} className="text-brand-200 hover:text-white">{t(l.key)}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-brand-300 sm:flex-row sm:justify-between">
          <p>{t('footer.emergency')}</p>
          <p>© {new Date().getFullYear()} FoodRescue. {t('footer.rights')}</p>
        </div>
      </div>
    </footer>
  )
}

export function SkipLink() {
  const { t } = useI18n()
  return (
    <a href="#main" className="sr-only z-[3000] rounded-full bg-brand-800 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
      {t('nav.skip')}
    </a>
  )
}

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <DemoBanner />
      <Header />
      <main id="main" className="flex-1" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
