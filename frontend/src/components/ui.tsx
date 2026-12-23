import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { useI18n } from '../i18n'
import { errorMessage } from '../lib/api'
import { cx } from '../lib/format'

// ---------------------------------------------------------------- buttons

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'light' | 'dark'
type Size = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55 select-none whitespace-nowrap'
const variants: Record<Variant, string> = {
  primary: 'bg-tomato-600 text-white hover:bg-tomato-700 active:bg-tomato-800',
  secondary: 'bg-white text-plum-900 ring-2 ring-inset ring-plum-900 hover:bg-plum-900 hover:text-white',
  ghost: 'text-plum-900 hover:bg-turmeric-100',
  danger: 'bg-white text-red-700 ring-2 ring-inset ring-red-600 hover:bg-red-600 hover:text-white',
  light: 'bg-white text-plum-900 hover:bg-turmeric-100',
  dark: 'bg-plum-900 text-white hover:bg-plum-800',
}
const sizes: Record<Size, string> = {
  sm: 'h-8 px-3.5 text-sm',
  md: 'h-10 px-5 text-sm',
  lg: 'h-13 px-7 text-lg',
}

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra?: string) {
  return cx(base, variants[variant], sizes[size], extra)
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }

export function Button({ variant = 'primary', size = 'md', loading, disabled, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function ButtonLink({ variant = 'primary', size = 'md', className, ...rest }: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />
}

// ---------------------------------------------------------------- layout bits

export function Card({ className, children, as: As = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' | 'li' }) {
  return <As className={cx('rounded-card bg-white shadow-card ring-1 ring-line/70', className)}>{children}</As>
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function SectionTitle({ eyebrow, title, sub, center }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; center?: boolean }) {
  return (
    <div className={cx('max-w-2xl', center && 'mx-auto text-center')}>
      {eyebrow && <p className="mb-1 font-semibold text-tomato-700">{eyebrow}</p>}
      <h2 className="text-3xl font-bold text-balance sm:text-4xl">{title}</h2>
      {sub && <p className="mt-3 text-lg text-pretty text-muted">{sub}</p>}
    </div>
  )
}

// ---------------------------------------------------------------- feedback

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('size-5 animate-spin text-tomato-600', className)} aria-hidden />
}

export function PageSpinner() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status">
      <Spinner className="size-7" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  )
}

type Tone = 'info' | 'success' | 'warning' | 'error'
const alertTones: Record<Tone, { box: string; Icon: typeof Info }> = {
  info: { box: 'bg-sky-50 text-sky-900 ring-sky-200', Icon: Info },
  success: { box: 'bg-brand-50 text-brand-900 ring-brand-200', Icon: CheckCircle2 },
  warning: { box: 'bg-amber-50 text-amber-900 ring-amber-200', Icon: AlertTriangle },
  error: { box: 'bg-red-50 text-red-900 ring-red-200', Icon: XCircle },
}

export function Alert({ tone = 'info', title, children, className, action }: { tone?: Tone; title?: ReactNode; children?: ReactNode; className?: string; action?: ReactNode }) {
  const { box, Icon } = alertTones[tone]
  return (
    <div className={cx('flex gap-3 rounded-2xl p-4 text-sm ring-1 ring-inset', box, className)} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-1' : undefined}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n()
  return (
    <Alert tone="error" title={t('common.error')} action={onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>}>
      {errorMessage(error)}
    </Alert>
  )
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-line bg-canvas/60 px-6 py-12 text-center">
      {icon && <div className="mb-3 rounded-full bg-white p-3 text-brand-600 shadow-card">{icon}</div>}
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

// ---------------------------------------------------------------- badges

export type BadgeTone = 'green' | 'amber' | 'red' | 'gray' | 'blue' | 'violet'
const badgeTones: Record<BadgeTone, string> = {
  green: 'bg-brand-50 text-brand-800 ring-brand-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  gray: 'bg-gray-100 text-gray-700 ring-gray-200',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
}

export function Badge({ tone = 'gray', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', badgeTones[tone], className)}>{children}</span>
}

const statusTone: Record<string, BadgeTone> = {
  AVAILABLE: 'green', VERIFIED: 'green', ACTIVE: 'green', DELIVERED: 'green', COMPLETED: 'green', CONFIRMED: 'green', RESOLVED: 'green',
  PENDING_REVIEW: 'amber', PENDING: 'amber', HELD: 'amber', OPEN: 'amber', IN_REVIEW: 'blue',
  ASSIGNED: 'blue', PICKUP_STARTED: 'blue', COLLECTED: 'violet', FULLY_RESERVED: 'violet',
  REJECTED: 'red', FAILED: 'red', SUSPENDED: 'red',
  CANCELLED: 'gray', EXPIRED: 'gray', RELEASED: 'gray', DISMISSED: 'gray',
}

export function StatusBadge({ status }: { status: string }) {
  const { tx } = useI18n()
  return <Badge tone={statusTone[status] ?? 'gray'}>{tx(`status.${status}`)}</Badge>
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const { tx } = useI18n()
  if (urgency === 'NORMAL') return null
  return (
    <span className={cx('rounded-full px-3 py-0.5 text-sm font-bold', urgency === 'CRITICAL' ? 'bg-tomato-600 text-white' : 'bg-turmeric-400 text-plum-950')}>
      {tx(`urgency.${urgency}`)}
    </span>
  )
}

// ---------------------------------------------------------------- forms

export const inputClass =
  'block w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-ink shadow-xs ring-1 ring-inset ring-line placeholder:text-gray-400 focus:ring-2 focus:ring-brand-500 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500 aria-[invalid=true]:ring-red-400 sm:text-sm'

export function Field({ label, hint, error, children, htmlFor, optional, className }: {
  label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor: string; optional?: boolean; className?: string
}) {
  const { t } = useI18n()
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">({t('common.optional')})</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-sm text-red-600">{error}</p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

type Labelled = { label: ReactNode; hint?: ReactNode; error?: string | null; optional?: boolean; wrapClass?: string }

export function TextInput({ label, hint, error, optional, wrapClass, id, className, ...rest }: Labelled & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} optional={optional} className={wrapClass}>
      <input id={fid} className={cx(inputClass, className)} aria-invalid={!!error || undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined} {...rest} />
    </Field>
  )
}

export function SelectInput({ label, hint, error, optional, wrapClass, id, className, children, ...rest }: Labelled & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} optional={optional} className={wrapClass}>
      <select id={fid} className={cx(inputClass, 'pr-9', className)} aria-invalid={!!error || undefined} {...rest}>
        {children}
      </select>
    </Field>
  )
}

export function TextArea({ label, hint, error, optional, wrapClass, id, className, ...rest }: Labelled & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} optional={optional} className={wrapClass}>
      <textarea id={fid} rows={3} className={cx(inputClass, className)} aria-invalid={!!error || undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined} {...rest} />
    </Field>
  )
}

export function Checkbox({ label, error, className, ...rest }: { label: ReactNode; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm">
        <input id={id} type="checkbox" className="mt-0.5 size-4 shrink-0 rounded border-gray-300 accent-brand-700" aria-invalid={!!error || undefined} {...rest} />
        <span>{label}</span>
      </label>
      {error && <p className="mt-1 ml-7 text-sm text-red-600">{error}</p>}
    </div>
  )
}

/** Toggle chips for picking several values (allergens, days, categories). */
export function ChipGroup<T extends string>({ options, value, onChange, label, render }: {
  options: readonly T[]; value: T[]; onChange: (v: T[]) => void; label: ReactNode; render: (v: T) => ReactNode
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o)
          return (
            <button key={o} type="button" aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
              className={cx('rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors',
                on ? 'bg-plum-900 text-white ring-plum-900' : 'bg-white text-ink ring-line hover:bg-turmeric-100')}>
              {render(o)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Segmented control for a small set of exclusive choices. */
export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-full bg-canvas p-1 ring-1 ring-line">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
            value === o.value ? 'bg-plum-900 text-white' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Puts server field errors (fieldErrors) next to their inputs. */
export function fieldError(errors: Record<string, string> | undefined, name: string) {
  return errors?.[name] ?? null
}

// ---------------------------------------------------------------- dialog

export function Modal({ open, onClose, title, children, footer, size = 'md' }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'md' | 'lg'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t } = useI18n()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose() }}
      className={cx('m-auto w-[calc(100%-2rem)] rounded-card bg-white p-0 text-ink shadow-lift backdrop:bg-brand-950/40 backdrop:backdrop-blur-[2px]',
        size === 'lg' ? 'max-w-2xl' : 'max-w-lg')}>
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button type="button" onClick={onClose} className="-mr-2 rounded-full p-1.5 text-muted hover:bg-canvas" aria-label={t('common.close')}>
              <X className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}

// ---------------------------------------------------------------- data display

const statTones = {
  default: 'bg-white shadow-card ring-1 ring-line/70',
  brand: 'bg-plum-900 text-white',
  tomato: 'bg-tomato-600 text-white',
  turmeric: 'bg-turmeric-400 text-plum-950',
  leaf: 'bg-brand-700 text-white',
  sky: 'bg-sky-300 text-plum-950',
}

export function Stat({ label, value, icon, hint, tone = 'default' }: { label: ReactNode; value: ReactNode; icon?: ReactNode; hint?: ReactNode; tone?: keyof typeof statTones }) {
  return (
    <div className={cx('rounded-card p-5', statTones[tone])}>
      <div className={cx('flex items-center gap-2 text-sm font-medium', tone === 'default' && 'text-muted')}>
        {icon}
        {label}
      </div>
      <div className="mt-2 font-display text-4xl leading-none font-bold tabular-nums">{value}</div>
      {hint && <div className={cx('mt-1 text-xs', tone === 'default' && 'text-muted')}>{hint}</div>}
    </div>
  )
}

export function Pagination({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  const { t } = useI18n()
  if (totalPages <= 1) return null
  return (
    <nav className="mt-6 flex items-center justify-between gap-3" aria-label="Pagination">
      <Button variant="secondary" size="sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>{t('common.previous')}</Button>
      <span className="text-sm text-muted">{t('common.page', { page: page + 1, total: totalPages })}</span>
      <Button variant="secondary" size="sm" disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}>{t('common.next')}</Button>
    </nav>
  )
}

export function DefinitionList({ items }: { items: { label: ReactNode; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {items.filter((i) => i.value !== null && i.value !== undefined && i.value !== '').map((i, idx) => (
        <div key={idx}>
          <dt className="text-muted">{i.label}</dt>
          <dd className="mt-0.5 font-medium">{i.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <span className={cx('inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-turmeric-300 text-sm font-semibold text-plum-950', className)} aria-hidden>
      {initials || '?'}
    </span>
  )
}
