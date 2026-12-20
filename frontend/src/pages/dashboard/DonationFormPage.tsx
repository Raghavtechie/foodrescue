import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ImagePlus, Info, X } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LocationPicker, type LatLng } from '../../components/LocationPicker'
import {
  Alert, Button, Card, Checkbox, ChipGroup, ErrorState, PageHeader, PageSpinner, SelectInput, TextArea, TextInput, fieldError,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, get, post, put } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { MAX_UPLOAD_BYTES, upload } from '../../lib/dashboard'
import { fromLocalInput, toLocalInput } from '../../lib/format'
import { useToast } from '../../lib/toast'
import {
  ALLERGENS, CATEGORIES, DIETS, FOOD_TYPES, STORAGES, UNITS, type Category, type CreateResult, type Diet, type Donation,
  type DonationRequest, type FoodType, type Storage, type Unit,
} from '../../lib/types'

type FormState = {
  title: string; description: string; category: Category; foodType: FoodType; diet: Diet; quantity: string; unit: Unit
  estimatedWeightKg: string; preparedAt: string; bestBefore: string; collectBy: string; storage: Storage; allergens: string[]
  pickupAddress: string; city: string; pickupInstructions: string; hygieneAttested: boolean
}

function blankForm(city: string): FormState {
  const now = Date.now()
  return {
    title: '', description: '', category: 'PREPARED_MEALS', foodType: 'PREPARED', diet: 'VEG', quantity: '', unit: 'SERVINGS',
    estimatedWeightKg: '', preparedAt: toLocalInput(new Date(now)), bestBefore: '', collectBy: toLocalInput(new Date(now + 3 * 3600_000)),
    storage: 'ROOM_TEMPERATURE', allergens: [], pickupAddress: '', city, pickupInstructions: '', hygieneAttested: false,
  }
}

function fromDonation(d: Donation): FormState {
  return {
    title: d.title, description: d.description ?? '', category: d.category, foodType: d.foodType, diet: d.diet, quantity: String(d.quantity),
    unit: d.unit, estimatedWeightKg: d.estimatedWeightKg != null ? String(d.estimatedWeightKg) : '',
    preparedAt: toLocalInput(new Date(d.preparedAt)), bestBefore: d.bestBefore ? d.bestBefore.slice(0, 10) : '',
    collectBy: toLocalInput(new Date(d.collectBy)), storage: d.storage, allergens: d.allergens, pickupAddress: d.pickupAddress ?? '',
    city: d.city, pickupInstructions: d.pickupInstructions ?? '', hygieneAttested: d.hygieneAttested,
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card as="section" className="p-5 sm:p-6">
      <h2 className="mb-5 text-lg font-semibold">{title}</h2>
      <div className="grid gap-5">{children}</div>
    </Card>
  )
}

function DonationForm({ initial, initialLoc, editId }: { initial: FormState; initialLoc: LatLng | null; editId?: string }) {
  const { t, tx, pick } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState<FormState>(initial)
  const [loc, setLoc] = useState<LatLng | null>(initialLoc)
  const [files, setFiles] = useState<File[]>([])
  const [confirmDup, setConfirmDup] = useState(false)
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }))
  const text = (k: keyof FormState) => (e: { target: { value: string } }) => set(k, e.target.value as never)

  const c = pick({
    en: { qtyLabel: 'Quantity', required: 'Required', future: 'Must be in the future', afterPrep: 'Must be after the preparation time', location: 'Choose the pickup point on the map',
      hygiene: 'Please confirm the food is fit to eat', positive: 'Enter a number above 0', photosHint: 'Up to 5 photos. You can add more later.', tooBig: '{name} is larger than 5 MB.',
      photoFailed: 'A photo could not be uploaded', bestBeforeHint: 'Only for packaged food.', dupTitle: 'Possible duplicate', fix: 'Please check the highlighted fields.' },
    hi: { qtyLabel: 'मात्रा', required: 'ज़रूरी', future: 'भविष्य का समय होना चाहिए', afterPrep: 'बनाने के समय के बाद होना चाहिए', location: 'नक्शे पर पिकअप स्थान चुनें',
      hygiene: 'कृपया पुष्टि करें कि भोजन खाने योग्य है', positive: '0 से बड़ी संख्या लिखें', photosHint: '5 फ़ोटो तक। बाद में और जोड़ सकते हैं।', tooBig: '{name} 5 MB से बड़ी है।',
      photoFailed: 'एक फ़ोटो अपलोड नहीं हो सकी', bestBeforeHint: 'केवल पैक्ड भोजन के लिए।', dupTitle: 'संभावित दोहराव', fix: 'कृपया चिह्नित फ़ील्ड जाँचें।' },
  })

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = c.required
    const qty = Number(f.quantity)
    if (!(qty > 0)) e.quantity = c.positive
    if (f.estimatedWeightKg && !(Number(f.estimatedWeightKg) > 0)) e.estimatedWeightKg = c.positive
    const prep = fromLocalInput(f.preparedAt)
    const by = fromLocalInput(f.collectBy)
    if (!prep) e.preparedAt = c.required
    if (!by) e.collectBy = c.required
    else if (new Date(by).getTime() <= Date.now()) e.collectBy = c.future
    else if (prep && new Date(by) <= new Date(prep)) e.collectBy = c.afterPrep
    if (!f.pickupAddress.trim()) e.pickupAddress = c.required
    if (!f.city.trim()) e.city = c.required
    if (!loc) e.location = c.location
    if (!f.hygieneAttested) e.hygieneAttested = c.hygiene
    return e
  }

  const body = (): DonationRequest => ({
    title: f.title.trim(), description: f.description.trim() || null, category: f.category, foodType: f.foodType, diet: f.diet,
    quantity: Number(f.quantity), unit: f.unit, estimatedWeightKg: f.estimatedWeightKg ? Number(f.estimatedWeightKg) : null,
    preparedAt: fromLocalInput(f.preparedAt)!, bestBefore: f.foodType === 'PACKAGED' && f.bestBefore ? f.bestBefore : null,
    collectBy: fromLocalInput(f.collectBy)!, storage: f.storage, allergens: f.allergens, hygieneAttested: f.hygieneAttested,
    pickupAddress: f.pickupAddress.trim(), city: f.city.trim(), latitude: loc!.lat, longitude: loc!.lng,
    pickupInstructions: f.pickupInstructions.trim() || null, confirmNotDuplicate: confirmDup,
  })

  const save = useMutation({
    mutationFn: async () => {
      const res = editId ? await put<CreateResult>(`/api/donations/${editId}`, body()) : await post<CreateResult>('/api/donations', body())
      let failed = 0
      for (const file of files) {
        try {
          await upload<Donation>(`/api/donations/${res.donation.id}/images`, { file })
        } catch {
          failed++
        }
      }
      return { res, failed }
    },
    onSuccess: ({ res, failed }) => {
      const d = res.donation
      qc.invalidateQueries({ queryKey: ['donations'] })
      qc.invalidateQueries({ queryKey: ['public', 'donations'] })
      toast({ kind: 'success', title: d.status === 'PENDING_REVIEW' ? t('form.sentForReview') : editId ? t('common.saved') : t('form.published'),
        body: res.warnings.length ? res.warnings.join(' ') : undefined })
      if (failed) toast({ kind: 'error', title: c.photoFailed })
      navigate(`/dashboard/donations/${d.id}`, { replace: true })
    },
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const errs = validate()
    setLocalErrors(errs)
    if (Object.keys(errs).length === 0) save.mutate()
  }

  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    const ok = picked.filter((file) => {
      if (file.size <= MAX_UPLOAD_BYTES) return true
      toast({ kind: 'error', title: c.tooBig.replace('{name}', file.name) })
      return false
    })
    setFiles((cur) => [...cur, ...ok].slice(0, 5))
  }

  const apiErr = save.error instanceof ApiError ? save.error : null
  const isDup = apiErr?.code === 'POSSIBLE_DUPLICATE'
  const err = (name: string) => localErrors[name] ?? fieldError(apiErr?.fieldErrors, name)
  const cookedAtRoom = f.foodType === 'PREPARED' && f.storage === 'ROOM_TEMPERATURE'

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6">
      <Section title={t('form.step.food')}>
        <TextInput label={t('form.title')} placeholder={t('form.titlePlaceholder')} value={f.title} onChange={text('title')} maxLength={120} error={err('title')} required />
        <TextArea label={t('form.description')} optional value={f.description} onChange={text('description')} maxLength={1000} />
        <div className="grid gap-5 sm:grid-cols-3">
          <SelectInput label={t('form.category')} value={f.category} onChange={text('category')}>
            {CATEGORIES.map((x) => <option key={x} value={x}>{tx(`category.${x}`)}</option>)}
          </SelectInput>
          <SelectInput label={t('form.foodType')} value={f.foodType} onChange={text('foodType')}>
            {FOOD_TYPES.map((x) => <option key={x} value={x}>{tx(`foodType.${x}`)}</option>)}
          </SelectInput>
          <SelectInput label={t('form.diet')} value={f.diet} onChange={text('diet')}>
            {DIETS.map((x) => <option key={x} value={x}>{tx(`diet.${x}`)}</option>)}
          </SelectInput>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <TextInput label={c.qtyLabel} type="number" inputMode="decimal" min="0" step="any" value={f.quantity} onChange={text('quantity')} error={err('quantity')} required />
          <SelectInput label={t('form.unit')} value={f.unit} onChange={text('unit')}>
            {UNITS.map((x) => <option key={x} value={x}>{tx(`unit.${x}`)}</option>)}
          </SelectInput>
          <TextInput label={t('form.weight')} optional type="number" inputMode="decimal" min="0" step="any" value={f.estimatedWeightKg} onChange={text('estimatedWeightKg')}
            error={err('estimatedWeightKg')} hint={t('form.weightHint')} />
        </div>
        <ChipGroup label={t('donation.allergens')} options={ALLERGENS} value={f.allergens as (typeof ALLERGENS)[number][]}
          onChange={(v) => set('allergens', v)} render={(a) => tx(`allergen.${a}`)} />
      </Section>

      <Section title={t('form.step.safety')}>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextInput label={t('form.preparedAt')} type="datetime-local" value={f.preparedAt} onChange={text('preparedAt')} error={err('preparedAt')} required />
          <TextInput label={t('form.collectBy')} type="datetime-local" value={f.collectBy} onChange={text('collectBy')} error={err('collectBy')} required />
          <SelectInput label={t('donation.storage')} value={f.storage} onChange={text('storage')}>
            {STORAGES.map((x) => <option key={x} value={x}>{tx(`storage.${x}`)}</option>)}
          </SelectInput>
          {f.foodType === 'PACKAGED' && (
            <TextInput label={t('form.bestBefore')} optional type="date" value={f.bestBefore} onChange={text('bestBefore')} hint={c.bestBeforeHint} error={err('bestBefore')} />
          )}
        </div>
        {cookedAtRoom && <Alert tone="info">{t('form.cookedRule')}</Alert>}
        <Checkbox label={t('form.hygiene')} checked={f.hygieneAttested} onChange={(e) => set('hygieneAttested', e.target.checked)} error={err('hygieneAttested')} />
      </Section>

      <Section title={t('form.step.pickup')}>
        <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
          <TextInput label={t('form.pickupAddress')} value={f.pickupAddress} onChange={text('pickupAddress')} maxLength={300} error={err('pickupAddress')} required />
          <TextInput label={t('auth.city')} value={f.city} onChange={text('city')} maxLength={80} error={err('city')} required />
        </div>
        <LocationPicker label={t('auth.location')} hint={t('auth.locationHint')} value={loc} onChange={setLoc} error={localErrors.location ?? fieldError(apiErr?.fieldErrors, 'latitude')} />
        <TextArea label={t('form.pickupInstructions')} optional placeholder={t('form.pickupInstructionsPlaceholder')} value={f.pickupInstructions}
          onChange={text('pickupInstructions')} maxLength={500} />
        {!editId && (
          <div>
            <p className="mb-2 text-sm font-medium">{t('donation.photos')} <span className="font-normal text-muted">({t('common.optional')})</span></p>
            {files.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2">
                {files.map((file, i) => (
                  <li key={i} className="inline-flex items-center gap-1.5 rounded-full bg-canvas py-1 pr-1.5 pl-3 text-sm ring-1 ring-line">
                    <span className="max-w-40 truncate">{file.name}</span>
                    <button type="button" onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))} aria-label={`${t('common.remove')} ${file.name}`}
                      className="rounded-full p-0.5 text-muted hover:bg-white hover:text-ink"><X className="size-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
            {files.length < 5 && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-brand-800 ring-1 ring-line hover:bg-brand-50 focus-within:ring-2 focus-within:ring-brand-500">
                <ImagePlus className="size-4" />{t('form.addPhotos')}
                <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFiles} />
              </label>
            )}
            <p className="mt-1.5 text-sm text-muted">{c.photosHint}</p>
          </div>
        )}
      </Section>

      {isDup && (
        <Alert tone="warning" title={c.dupTitle}>
          <p>{apiErr.message}</p>
          <Checkbox className="mt-3" label={t('form.confirmNotDuplicate')} checked={confirmDup} onChange={(e) => setConfirmDup(e.target.checked)} />
        </Alert>
      )}
      {apiErr && !isDup && <Alert tone="error" title={Object.keys(apiErr.fieldErrors).length ? c.fix : undefined}>{apiErr.message}</Alert>}
      {save.error && !apiErr && <ErrorState error={save.error} />}
      {Object.keys(localErrors).length > 0 && <Alert tone="error">{c.fix}</Alert>}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="mr-auto flex items-center gap-1.5 text-sm text-muted"><Info className="size-4" />{t('donation.safetyNote')}</p>
        <Button type="submit" size="lg" loading={save.isPending} disabled={isDup && !confirmDup}>
          {editId ? t('form.saveChanges') : t('form.publish')}
        </Button>
      </div>
    </form>
  )
}

function BackLink({ to, label }: { to: string; label: string }) {
  return <Link to={to} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" />{label}</Link>
}

export function NewDonationPage() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [initial] = useState(() => blankForm(user?.city ?? ''))
  const loc = user?.latitude != null && user.longitude != null ? { lat: user.latitude, lng: user.longitude } : null
  return (
    <>
      <BackLink to="/dashboard/donations" label={t('app.myListings')} />
      <PageHeader title={t('form.newTitle')} />
      <DonationForm initial={initial} initialLoc={loc} />
    </>
  )
}

export function EditDonationPage() {
  const { id = '' } = useParams()
  const { t, pick } = useI18n()
  const q = useQuery({ queryKey: ['donations', 'detail', id], queryFn: () => get<Donation>(`/api/public/donations/${id}`) })
  const c = pick({ en: { locked: 'Only active listings with no reservations can be edited. You can still cancel it.' },
    hi: { locked: 'केवल बिना आरक्षण वाली सक्रिय लिस्टिंग बदली जा सकती है। आप इसे रद्द कर सकते हैं।' } })
  return (
    <>
      <BackLink to={`/dashboard/donations/${id}`} label={t('common.back')} />
      <PageHeader title={t('form.editTitle')} />
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : !q.data.canEdit ? (
        <Alert tone="warning">{c.locked}</Alert>
      ) : (
        <DonationForm key={q.data.id} initial={fromDonation(q.data)} initialLoc={{ lat: q.data.latitude, lng: q.data.longitude }} editId={q.data.id} />
      )}
    </>
  )
}
