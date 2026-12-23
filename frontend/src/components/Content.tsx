import { ArrowRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '../lib/format'
import { ButtonLink } from './ui'

// Building blocks for the public information pages, so they share one look.

const heroTones = {
  turmeric: 'bg-turmeric-400 text-plum-950',
  blush: 'bg-blush-300 text-plum-950',
  leaf: 'bg-brand-700 text-white',
  sky: 'bg-sky-300 text-plum-950',
  plum: 'bg-plum-900 text-white',
}

export function PageHero({ eyebrow, title, lead, children, icon: Icon, tone = 'turmeric' }: {
  eyebrow?: string; title: ReactNode; lead?: ReactNode; children?: ReactNode; icon?: LucideIcon; tone?: keyof typeof heroTones
}) {
  return (
    <section className={cx('relative overflow-hidden', heroTones[tone])}>
      {Icon && <Icon aria-hidden strokeWidth={1.2} className="pointer-events-none absolute -right-10 -bottom-12 size-72 opacity-20 max-sm:hidden" />}
      <div className="relative mx-auto max-w-5xl px-4 pt-14 pb-12 sm:px-6 lg:px-8 lg:pt-20">
        {eyebrow && <p className="mb-1 text-lg font-semibold">{eyebrow}</p>}
        <h1 className="max-w-3xl text-5xl leading-none font-extrabold text-balance text-inherit sm:text-6xl">{title}</h1>
        {lead && <p className="mt-4 max-w-2xl text-xl text-pretty">{lead}</p>}
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  )
}

export function Section({ title, sub, children, className, muted }: { title?: ReactNode; sub?: ReactNode; children: ReactNode; className?: string; muted?: boolean }) {
  return (
    <section className={cx(muted && 'bg-canvas', className)}>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        {title && <h2 className="text-2xl font-bold text-balance sm:text-3xl">{title}</h2>}
        {sub && <p className="mt-2 max-w-2xl text-muted">{sub}</p>}
        <div className={title || sub ? 'mt-8' : undefined}>{children}</div>
      </div>
    </section>
  )
}

export type Feature = { title: string; body: string }

export function FeatureGrid({ items, icons, cols = 3 }: { items: Feature[]; icons?: LucideIcon[]; cols?: 2 | 3 }) {
  return (
    <ul className={cx('grid gap-5 sm:grid-cols-2', cols === 3 && 'lg:grid-cols-3')}>
      {items.map((f, i) => {
        const Icon = icons?.[i % icons.length]
        return (
          <li key={f.title} className="rounded-card bg-white p-6 shadow-card ring-1 ring-line/70">
            {Icon && <span className={cx('inline-flex rounded-full p-3', iconTones[i % iconTones.length])}><Icon className="size-5" /></span>}
            <h3 className={cx('font-semibold', Icon && 'mt-4')}>{f.title}</h3>
            <p className="mt-1.5 text-sm text-pretty text-muted">{f.body}</p>
          </li>
        )
      })}
    </ul>
  )
}

const iconTones = ['bg-turmeric-400 text-plum-950', 'bg-tomato-600 text-white', 'bg-sky-300 text-plum-950', 'bg-brand-600 text-white']

export function Steps({ items }: { items: Feature[] }) {
  return (
    <ol className="relative space-y-6 border-l-2 border-turmeric-300 pl-8">
      {items.map((s, i) => (
        <li key={s.title} className="relative">
          <span className="absolute top-0 -left-[2.95rem] flex size-9 items-center justify-center rounded-full bg-tomato-600 text-sm font-bold text-white ring-4 ring-white">{i + 1}</span>
          <h3 className="font-semibold">{s.title}</h3>
          <p className="mt-1 text-pretty text-muted">{s.body}</p>
        </li>
      ))}
    </ol>
  )
}

export function Checklist({ items, tone = 'good' }: { items: string[]; tone?: 'good' | 'bad' }) {
  return (
    <ul className="space-y-2.5">
      {items.map((s) => (
        <li key={s} className="flex gap-3">
          <span aria-hidden className={cx('mt-1 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white', tone === 'good' ? 'bg-brand-600' : 'bg-red-500')}>
            {tone === 'good' ? '✓' : '✕'}
          </span>
          <span className="text-pretty">{s}</span>
        </li>
      ))}
    </ul>
  )
}

export function CtaBand({ title, body, to, action }: { title: string; body?: string; to: string; action: string }) {
  return (
    <section className="bg-turmeric-400">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center lg:px-8">
        <div>
          <h2 className="text-4xl leading-none font-bold sm:text-5xl">{title}</h2>
          {body && <p className="mt-2 text-lg">{body}</p>}
        </div>
        <ButtonLink to={to} size="lg">{action} <ArrowRight className="size-5" /></ButtonLink>
      </div>
    </section>
  )
}

/** Long-form text (terms, privacy): readable measure and spacing without a typography plugin. */
export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 text-pretty sm:px-6 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5 [&_p]:text-ink/90">
      {children}
    </div>
  )
}
