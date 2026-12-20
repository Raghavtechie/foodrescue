import { Bell, CheckCircle2, X, XCircle } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cx } from './format'

type ToastKind = 'success' | 'error' | 'notice'
type Toast = { id: number; kind: ToastKind; title: string; body?: string; link?: string | null }
type Push = (t: Omit<Toast, 'id'>) => void

const ToastContext = createContext<Push>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

const icons = { success: CheckCircle2, error: XCircle, notice: Bell }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const next = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), [])

  const push = useCallback<Push>(
    (t) => {
      const id = next.current++
      setToasts((ts) => [...ts.slice(-3), { ...t, id }])
      window.setTimeout(() => dismiss(id), t.kind === 'error' ? 8000 : 5000)
    },
    [dismiss],
  )

  const value = useMemo(() => push, [push])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-[2000] flex flex-col items-center gap-2 p-4 sm:items-end">
        {toasts.map((t) => {
          const Icon = icons[t.kind]
          const content = (
            <>
              <Icon className={cx('mt-0.5 size-5 shrink-0', t.kind === 'error' ? 'text-red-600' : 'text-brand-600')} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.body && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{t.body}</p>}
              </div>
            </>
          )
          return (
            <div key={t.id} className="pointer-events-auto flex w-full max-w-sm animate-fade-up items-start gap-3 rounded-2xl bg-white p-4 shadow-lift ring-1 ring-line">
              {t.link ? (
                <Link to={t.link} className="flex min-w-0 flex-1 gap-3" onClick={() => dismiss(t.id)}>{content}</Link>
              ) : (
                <div className="flex min-w-0 flex-1 gap-3">{content}</div>
              )}
              <button type="button" onClick={() => dismiss(t.id)} className="-m-1 rounded-full p-1 text-muted hover:bg-canvas" aria-label="Dismiss">
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
