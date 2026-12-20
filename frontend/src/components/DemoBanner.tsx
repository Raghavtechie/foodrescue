import { FlaskConical } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { usePublicConfig } from '../lib/publicQueries'

/**
 * Shown on every page while the server runs as the public demo (DEMO_MODE=true), so sample data is
 * never mistaken for real people, organizations or impact figures. Renders nothing otherwise.
 */
export function DemoBanner({ showCta = true }: { showCta?: boolean }) {
  const { t } = useI18n()
  const { data } = usePublicConfig()
  if (!data?.demoMode) return null
  return (
    <div role="note" className="bg-amber-50 text-amber-950 ring-1 ring-amber-200">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-sm sm:px-6 lg:px-8">
        <FlaskConical aria-hidden className="size-4 shrink-0" />
        <span>{t('demo.banner')}</span>
        {showCta && (
          <Link to="/login" className="font-semibold underline underline-offset-2 hover:text-amber-800">
            {t('demo.bannerCta')}
          </Link>
        )}
      </div>
    </div>
  )
}
