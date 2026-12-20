import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { en, type MessageKey } from './en'
import { hi } from './hi'

export type Lang = 'en' | 'hi'
export type { MessageKey }

const STORAGE_KEY = 'fr.lang'
const dictionaries: Record<Lang, Partial<Record<MessageKey, string>>> = { en, hi }

type Vars = Record<string, string | number>

type I18n = {
  lang: Lang
  setLang: (l: Lang) => void
  /** Looks up a key; falls back to English, then to the key itself. Replaces {name} placeholders. */
  t: (key: MessageKey, vars?: Vars) => string
  /** For keys built at runtime, such as `status.${status}`. Falls back to the raw value, made readable. */
  tx: (key: string, vars?: Vars) => string
  /** Picks the right string from inline {en, hi} content blocks (used for long page copy). */
  pick: <T>(content: { en: T; hi?: T }) => T
}

const I18nContext = createContext<I18n | null>(null)

function fill(s: string, vars?: Vars) {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
}

function readable(raw: string) {
  const last = raw.includes('.') ? raw.slice(raw.lastIndexOf('.') + 1) : raw
  return last.charAt(0) + last.slice(1).toLowerCase().replace(/_/g, ' ')
}

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'hi') return saved
  } catch {
    /* storage blocked */
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('hi') ? 'hi' : 'en'
}

export function I18nProvider({ children, initial }: { children: ReactNode; initial?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initial ?? initialLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem(STORAGE_KEY, l)
    } catch {
      /* storage blocked */
    }
  }, [])

  const value = useMemo<I18n>(() => {
    const dict = dictionaries[lang]
    const t = (key: MessageKey, vars?: Vars) => fill(dict[key] ?? en[key] ?? key, vars)
    const tx = (key: string, vars?: Vars) => {
      const s = dict[key as MessageKey] ?? en[key as MessageKey]
      return s ? fill(s, vars) : readable(key)
    }
    const pick = <T,>(content: { en: T; hi?: T }) => (lang === 'hi' && content.hi !== undefined ? content.hi : content.en)
    return { lang, setLang, t, tx, pick }
  }, [lang, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}
