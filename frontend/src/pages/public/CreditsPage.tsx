import { PageHero, Section } from '../../components/Content'
import { useI18n } from '../../i18n'
import { PHOTO_CREDITS } from '../../lib/foodPhotos'

export function CreditsPage() {
  const { t, pick } = useI18n()
  const c = pick({
    en: { lead: 'Openly licensed photos from Wikimedia Commons. We cropped and resized them.', by: 'by' },
    hi: { lead: 'विकिमीडिया कॉमन्स की खुले लाइसेंस वाली तस्वीरें। हमने इन्हें काटा और छोटा किया है।', by: 'लेखक' },
  })
  return (
    <>
      <PageHero title={t('nav.credits')} lead={c.lead} />
      <Section>
        <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {PHOTO_CREDITS.map((p) => (
            <li key={p.file} className="flex items-center gap-4">
              <img src={`/food/${p.file}.webp`} alt="" loading="lazy" className="h-16 w-24 shrink-0 rounded-xl object-cover" />
              <p className="text-sm">
                <a href={p.source} className="font-semibold underline underline-offset-2">{p.title}</a><br />
                {c.by} {p.author}, <a href={p.licenceUrl} className="underline underline-offset-2">{p.licence}</a>
              </p>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}
