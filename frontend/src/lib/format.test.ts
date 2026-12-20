import { describe, expect, it } from 'vitest'
import { cx, formatBytes, formatKm, formatNumber, formatPercent, fromLocalInput, initials, relativeTime, timeLeft, toLocalInput } from './format'

describe('India-time datetime-local conversion', () => {
  it('reads an input value as IST (UTC+05:30)', () => {
    expect(fromLocalInput('2026-12-18T17:30')).toBe('2026-12-18T12:00:00.000Z')
  })

  it('crosses midnight correctly', () => {
    expect(fromLocalInput('2026-12-19T03:00')).toBe('2026-12-18T21:30:00.000Z')
  })

  it('round-trips with toLocalInput whatever the browser zone', () => {
    const iso = '2026-12-18T21:30:00.000Z'
    expect(toLocalInput(new Date(iso))).toBe('2026-12-19T03:00')
    expect(fromLocalInput(toLocalInput(new Date(iso)))).toBe(iso)
  })

  it('rejects empty or malformed values', () => {
    expect(fromLocalInput('')).toBeNull()
    expect(fromLocalInput('18/12/2026 17:30')).toBeNull()
  })
})

describe('timeLeft', () => {
  const now = Date.parse('2026-12-18T12:00:00Z')
  it('splits the remaining time into hours and minutes', () => {
    expect(timeLeft('2026-12-18T14:15:30Z', now)).toEqual({ hours: 2, minutes: 15 })
  })
  it('returns null once the deadline has passed', () => {
    expect(timeLeft('2026-12-18T12:00:00Z', now)).toBeNull()
    expect(timeLeft('2026-12-18T11:00:00Z', now)).toBeNull()
  })
})

describe('relativeTime', () => {
  const now = Date.parse('2026-12-18T12:00:00Z')
  it('uses minutes under an hour, hours under two days, then days', () => {
    expect(relativeTime('2026-12-18T12:35:00Z', 'en', now)).toBe('in 35 minutes')
    expect(relativeTime('2026-12-18T09:00:00Z', 'en', now)).toBe('3 hours ago')
    expect(relativeTime('2026-12-21T12:00:00Z', 'en', now)).toBe('in 3 days')
  })
  it('is empty for a missing date', () => {
    expect(relativeTime(null)).toBe('')
  })
})

describe('numbers', () => {
  it('groups digits the Indian way', () => {
    expect(formatNumber(1234567)).toBe('12,34,567')
  })
  it('limits fraction digits', () => {
    expect(formatNumber(2.345, 'en', 1)).toBe('2.3')
    expect(formatNumber(2.345)).toBe('2')
  })
  it('treats missing values as zero', () => {
    expect(formatNumber(null)).toBe('0')
    expect(formatNumber(Number.NaN)).toBe('0')
  })
  it('formats percentages and shows a dash when unknown', () => {
    expect(formatPercent(0.666)).toBe('67%')
    expect(formatPercent(null)).toBe('–')
  })
  it('formats distances', () => {
    expect(formatKm(0.42)).toBe('420 m')
    expect(formatKm(3.26)).toBe('3.3 km')
    expect(formatKm(12.6)).toBe('13 km')
    expect(formatKm(null)).toBe('')
  })
  it('formats file sizes', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
  })
})

describe('small helpers', () => {
  it('builds initials from the first and last name', () => {
    expect(initials('Asha Rao')).toBe('AR')
    expect(initials('  meera  ')).toBe('M')
    expect(initials('Ravi Kumar Singh')).toBe('RS')
    expect(initials(null)).toBe('?')
  })
  it('joins only truthy class names', () => {
    expect(cx('a', false, null, undefined, 'b')).toBe('a b')
  })
})
