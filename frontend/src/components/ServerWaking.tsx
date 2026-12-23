import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { usePublicConfig } from '../lib/publicQueries'
import { Spinner } from './ui'

const SHOW_AFTER_MS = 4_000

/** Explains a slow first load while a sleeping server starts, then reloads whatever failed in the meantime. */
export function ServerWaking() {
  const { t } = useI18n()
  const { isPending } = usePublicConfig()
  const qc = useQueryClient()
  const [slow, setSlow] = useState(false)
  const wasSlow = useRef(false)

  useEffect(() => {
    if (!isPending) return
    const timer = setTimeout(() => {
      wasSlow.current = true
      setSlow(true)
    }, SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [isPending])

  useEffect(() => {
    if (isPending || !wasSlow.current) return
    wasSlow.current = false
    void qc.invalidateQueries({ predicate: (q) => q.state.status === 'error' })
  }, [isPending, qc])

  if (!slow || !isPending) return null
  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-[1200] mx-auto flex max-w-md items-center gap-4 rounded-card bg-white p-4 shadow-lift ring-1 ring-line">
      <Spinner className="size-6 shrink-0" />
      <div>
        <p className="font-semibold">{t('server.waking')}</p>
        <p className="text-sm text-muted">{t('server.wakingSub')}</p>
      </div>
    </div>
  )
}
