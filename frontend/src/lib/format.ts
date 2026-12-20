// Display helpers. All times are shown in India time, whatever the browser's zone, because
// pickups happen in India and the backend reports dates in Asia/Kolkata.

export const TIME_ZONE = 'Asia/Kolkata'

function locale(lang: string) {
  return lang === 'hi' ? 'hi-IN' : 'en-IN'
}

export function formatDateTime(iso: string | null | undefined, lang = 'en'): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat(locale(lang), {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatDate(iso: string | null | undefined, lang = 'en'): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat(locale(lang), { timeZone: TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  )
}

export function formatTime(iso: string | null | undefined, lang = 'en'): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat(locale(lang), { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
}

/** "in 2 h 15 min" / "35 min ago", for deadlines and activity. */
export function relativeTime(iso: string | null | undefined, lang = 'en', now = Date.now()): string {
  if (!iso) return ''
  const diffMs = new Date(iso).getTime() - now
  const rtf = new Intl.RelativeTimeFormat(locale(lang), { numeric: 'auto' })
  const mins = Math.round(diffMs / 60000)
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute')
  const hours = Math.round(diffMs / 3600000)
  if (Math.abs(hours) < 48) return rtf.format(hours, 'hour')
  return rtf.format(Math.round(diffMs / 86400000), 'day')
}

/** Hours and minutes left until a deadline, or null once it has passed. */
export function timeLeft(iso: string, now = Date.now()): { hours: number; minutes: number } | null {
  const ms = new Date(iso).getTime() - now
  if (ms <= 0) return null
  const total = Math.floor(ms / 60000)
  return { hours: Math.floor(total / 60), minutes: total % 60 }
}

export function formatNumber(n: number | null | undefined, lang = 'en', maxFraction = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '0'
  return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: maxFraction }).format(n)
}

/** 1250 -> "1.3K" (Indian lakh/crore grouping is kept for full numbers via formatNumber). */
export function compactNumber(n: number | null | undefined, lang = 'en'): string {
  if (n === null || n === undefined) return '0'
  return new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

export function formatPercent(ratio: number | null | undefined, lang = 'en'): string {
  if (ratio === null || ratio === undefined) return '–'
  return new Intl.NumberFormat(locale(lang), { style: 'percent', maximumFractionDigits: 0 }).format(ratio)
}

export function formatKm(km: number | null | undefined): string {
  if (km === null || km === undefined) return ''
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Value for <input type="datetime-local">, in India time. */
export function toLocalInput(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

/** Reads an <input type="datetime-local"> value as India time and returns an ISO instant. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!m) return null
  // India has no daylight saving: always UTC+05:30.
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - (5 * 60 + 30) * 60000
  return new Date(utc).toISOString()
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase()
}

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}
