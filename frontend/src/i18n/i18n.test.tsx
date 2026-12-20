import { act, render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { en, type MessageKey } from './en'
import { hi } from './hi'
import { I18nProvider, useI18n, type Lang } from './index'

const wrap = (lang: Lang) => ({ children }: { children: ReactNode }) => <I18nProvider initial={lang}>{children}</I18nProvider>

describe('dictionaries', () => {
  const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

  it('Hindi only has keys that exist in English', () => {
    const extra = Object.keys(hi).filter((k) => !(k in en))
    expect(extra).toEqual([])
  })

  it('Hindi keeps the same {placeholders} as English', () => {
    const wrong = (Object.keys(hi) as MessageKey[]).filter((k) => hi[k] && JSON.stringify(placeholders(hi[k]!)) !== JSON.stringify(placeholders(en[k])))
    expect(wrong).toEqual([])
  })

  it('has no empty strings', () => {
    expect(Object.entries(en).filter(([, v]) => !v.trim())).toEqual([])
    expect(Object.entries(hi).filter(([, v]) => !v || !v.trim())).toEqual([])
  })
})

describe('useI18n', () => {
  it('translates and fills placeholders', () => {
    const { result } = renderHook(() => useI18n(), { wrapper: wrap('en') })
    expect(result.current.t('role.NGO')).toBe(en['role.NGO'])
  })

  it('uses Hindi when chosen and English for a missing Hindi key', () => {
    const { result } = renderHook(() => useI18n(), { wrapper: wrap('hi') })
    const missing = (Object.keys(en) as MessageKey[]).find((k) => !(k in hi))
    const present = (Object.keys(hi) as MessageKey[])[0]
    expect(result.current.t(present)).toBe(hi[present])
    if (missing) expect(result.current.t(missing)).toBe(en[missing])
  })

  it('makes unknown runtime keys readable', () => {
    const { result } = renderHook(() => useI18n(), { wrapper: wrap('en') })
    expect(result.current.tx('status.SOMETHING_NEW')).toBe('Something new')
    expect(result.current.tx('status.AVAILABLE')).toBe(en['status.AVAILABLE' as MessageKey])
  })

  it('picks inline copy by language, falling back to English', () => {
    const { result } = renderHook(() => useI18n(), { wrapper: wrap('hi') })
    expect(result.current.pick({ en: 'Hello', hi: 'नमस्ते' })).toBe('नमस्ते')
    expect(result.current.pick({ en: 'Only English' })).toBe('Only English')
  })

  it('switches language, saves the choice and sets <html lang>', () => {
    function Switch() {
      const { lang, setLang, pick } = useI18n()
      return <button onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}>{pick({ en: 'English', hi: 'हिंदी' })}</button>
    }
    render(<I18nProvider initial="en"><Switch /></I18nProvider>)
    expect(document.documentElement.lang).toBe('en')
    act(() => screen.getByRole('button').click())
    expect(screen.getByRole('button').textContent).toBe('हिंदी')
    expect(localStorage.getItem('fr.lang')).toBe('hi')
    expect(document.documentElement.lang).toBe('hi')
  })

  it('throws outside the provider', () => {
    expect(() => renderHook(() => useI18n())).toThrow(/I18nProvider/)
  })
})
