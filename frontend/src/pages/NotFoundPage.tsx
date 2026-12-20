import { useI18n } from '../i18n'
import { ButtonLink } from '../components/ui'

export function NotFoundPage() {
  const { t } = useI18n()
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-6xl font-bold text-brand-200">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t('common.notFound')}</h1>
      <p className="mt-2 text-muted">{t('common.notFoundBody')}</p>
      <ButtonLink to="/" className="mt-8">{t('common.goHome')}</ButtonLink>
    </div>
  )
}
