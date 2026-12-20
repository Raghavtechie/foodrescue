import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ExternalLink, ImagePlus, Package, Pencil, Plus, Trash2, XCircle } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Alert, Badge, Button, ButtonLink, Card, DefinitionList, EmptyState, ErrorState, Modal, PageHeader, PageSpinner, Pagination,
  Spinner, StatusBadge, TextArea, UrgencyBadge,
} from '../../components/ui'
import { DeadlineText } from '../../components/DonationCard'
import { useI18n } from '../../i18n'
import { del, get, post } from '../../lib/api'
import { imageName, isActiveListing, MAX_UPLOAD_BYTES, upload } from '../../lib/dashboard'
import { formatDateTime, formatNumber } from '../../lib/format'
import { useToast } from '../../lib/toast'
import type { Donation, Page, Reservation } from '../../lib/types'
import { ListingRow, RowList } from './rows'

export function MyListingsPage() {
  const { t, pick } = useI18n()
  const [page, setPage] = useState(0)
  const q = useQuery({ queryKey: ['donations', 'mine', page], queryFn: () => get<Page<Donation>>('/api/donations/mine', { page, size: 20 }) })
  const c = pick({
    en: { sub: 'Everything you have shared, newest first.', empty: 'You have not listed any food yet.', emptyBody: 'Post surplus food in about two minutes. Nearby NGOs are notified straight away.' },
    hi: { sub: 'आपने जो कुछ साझा किया, नया सबसे पहले।', empty: 'आपने अभी तक कोई भोजन लिस्ट नहीं किया।', emptyBody: 'लगभग दो मिनट में बचा भोजन पोस्ट करें। पास के NGO को तुरंत सूचना जाती है।' },
  })
  const newBtn = <ButtonLink to="/dashboard/donations/new"><Plus className="size-4" />{t('app.newListing')}</ButtonLink>
  return (
    <>
      <PageHeader title={t('app.myListings')} subtitle={c.sub} actions={newBtn} />
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<Package className="size-6" />} title={c.empty} action={newBtn}>{c.emptyBody}</EmptyState>
      ) : (
        <Card className="p-3">
          <RowList>{q.data.items.map((d) => <ListingRow key={d.id} d={d} />)}</RowList>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </Card>
      )}
    </>
  )
}

function Photos({ d }: { d: Donation }) {
  const { t, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const c = pick({ en: { tooBig: 'Each photo must be 5 MB or smaller.', none: 'No photos yet. Photos help NGOs judge the food.' },
    hi: { tooBig: 'हर फ़ोटो 5 MB या उससे छोटी होनी चाहिए।', none: 'अभी कोई फ़ोटो नहीं। फ़ोटो से NGO को भोजन समझने में मदद मिलती है।' } })
  const refresh = (next: Donation) => {
    qc.setQueryData(['donations', 'detail', d.id], next)
    qc.invalidateQueries({ queryKey: ['donations', 'mine'] })
  }
  const add = useMutation({
    mutationFn: (file: File) => upload<Donation>(`/api/donations/${d.id}/images`, { file }),
    onSuccess: refresh,
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  const remove = useMutation({
    mutationFn: (url: string) => del<Donation>(`/api/donations/${d.id}/images/${encodeURIComponent(imageName(url))}`),
    onSuccess: refresh,
    onError: (e) => toast({ kind: 'error', title: t('common.error'), body: e.message }),
  })
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_UPLOAD_BYTES) return toast({ kind: 'error', title: c.tooBig })
    add.mutate(file)
  }
  const editable = isActiveListing(d)
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{t('donation.photos')}</h2>
      {d.imageUrls.length === 0 && <p className="mt-2 text-sm text-muted">{c.none}</p>}
      <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
        {d.imageUrls.map((u) => (
          <li key={u} className="relative">
            <img src={u} alt="" className="aspect-square w-full rounded-xl object-cover ring-1 ring-line" />
            {editable && (
              <button type="button" onClick={() => remove.mutate(u)} disabled={remove.isPending} aria-label={t('common.remove')}
                className="absolute top-1.5 right-1.5 rounded-full bg-white/90 p-1.5 text-red-600 shadow hover:bg-white">
                <Trash2 className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editable && (
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-brand-800 ring-1 ring-line hover:bg-brand-50 focus-within:ring-2 focus-within:ring-brand-500">
          {add.isPending ? <Spinner className="size-4" /> : <ImagePlus className="size-4" />}
          {t('form.addPhotos')}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} disabled={add.isPending} />
        </label>
      )}
    </Card>
  )
}

function ReservationsForListing({ id }: { id: string }) {
  const { tx, pick, lang } = useI18n()
  const q = useQuery({ queryKey: ['reservations', 'for-donation', id], queryFn: () => get<Reservation[]>(`/api/reservations/for-donation/${id}`) })
  const c = pick({ en: { title: 'Who reserved it', none: 'No reservations yet.', mission: 'View pickup' }, hi: { title: 'किसने आरक्षित किया', none: 'अभी कोई आरक्षण नहीं।', mission: 'पिकअप देखें' } })
  return (
    <Card className="p-5">
      <h2 className="font-semibold">{c.title}</h2>
      {q.isPending ? <div className="py-4"><Spinner /></div> : q.isError ? <ErrorState error={q.error} /> : q.data.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{c.none}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70 text-sm">
          {q.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <span className="font-medium">{r.requesterName}</span>
              <Badge>{tx(`role.${r.requesterRole}`)}</Badge>
              <span>{formatNumber(r.quantity, lang, 1)} {tx(`unit.${r.unit}`)}</span>
              <StatusBadge status={r.status} />
              <span className="text-muted">{formatDateTime(r.createdAt, lang)}</span>
              {r.missionId != null && <Link to={`/dashboard/missions/${r.missionId}`} className="ml-auto font-semibold text-brand-800 hover:underline">{c.mission}</Link>}
            </li>
          ))}
        </ul>
      )}
      {q.data && q.data.some((r) => r.note) && (
        <ul className="mt-2 space-y-1 text-sm text-muted">
          {q.data.filter((r) => r.note).map((r) => <li key={r.id}><span className="font-medium text-ink">{r.requesterName}:</span> {r.note}</li>)}
        </ul>
      )}
    </Card>
  )
}

export function ManageListingPage() {
  const { id = '' } = useParams()
  const { t, tx, pick, lang } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const q = useQuery({ queryKey: ['donations', 'detail', id], queryFn: () => get<Donation>(`/api/public/donations/${id}`) })
  const c = pick({
    en: { back: 'My listings', publicPage: 'Public page', cancelled: 'Listing cancelled.', cancelBody: 'Reservations that are on hold are released and the NGOs are told. This cannot be undone.',
      dup: 'Our system thinks this may repeat another of your listings. An admin may check it.', review: 'This listing is waiting for a quick check by our team before it goes live.',
      rejected: 'This listing was not approved.' },
    hi: { back: 'मेरी लिस्टिंग', publicPage: 'सार्वजनिक पेज', cancelled: 'लिस्टिंग रद्द हुई।', cancelBody: 'रोके गए आरक्षण छोड़ दिए जाएँगे और NGO को बताया जाएगा। इसे वापस नहीं किया जा सकता।',
      dup: 'हमारे सिस्टम के अनुसार यह आपकी किसी और लिस्टिंग जैसी हो सकती है। एडमिन इसे जाँच सकते हैं।', review: 'यह लिस्टिंग लाइव होने से पहले हमारी टीम की जाँच का इंतज़ार कर रही है।',
      rejected: 'यह लिस्टिंग स्वीकृत नहीं हुई।' },
  })
  const cancel = useMutation({
    mutationFn: () => post<Donation>(`/api/donations/${id}/cancel`, { reason: reason.trim() || null }),
    onSuccess: (d) => {
      qc.setQueryData(['donations', 'detail', id], d)
      qc.invalidateQueries({ queryKey: ['donations'] })
      qc.invalidateQueries({ queryKey: ['reservations'] })
      setCancelOpen(false)
      toast({ kind: 'success', title: c.cancelled })
    },
  })

  if (q.isPending) return <PageSpinner />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const d = q.data
  const active = isActiveListing(d)
  return (
    <>
      <Link to="/dashboard/donations" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><ArrowLeft className="size-4" />{c.back}</Link>
      <PageHeader
        title={<span className="flex flex-wrap items-center gap-3">{d.title}<StatusBadge status={d.status} />{active && <UrgencyBadge urgency={d.urgency} />}</span>}
        subtitle={active ? <DeadlineText iso={d.collectBy} /> : undefined}
        actions={
          <>
            {d.status === 'AVAILABLE' || d.status === 'FULLY_RESERVED'
              ? <ButtonLink to={`/donations/${d.id}`} variant="secondary"><ExternalLink className="size-4" />{c.publicPage}</ButtonLink> : null}
            {d.canEdit && <ButtonLink to={`/dashboard/donations/${d.id}/edit`} variant="secondary"><Pencil className="size-4" />{t('common.edit')}</ButtonLink>}
            {active && <Button variant="danger" onClick={() => setCancelOpen(true)}><XCircle className="size-4" />{t('donation.cancelListing')}</Button>}
          </>
        } />

      <div className="grid gap-6">
        {d.status === 'PENDING_REVIEW' && <Alert tone="info">{c.review}</Alert>}
        {d.status === 'REJECTED' && <Alert tone="error" title={c.rejected}>{d.reviewNotes}</Alert>}
        {d.status !== 'REJECTED' && d.reviewNotes && <Alert tone="info" title={t('donation.reviewNotes')}>{d.reviewNotes}</Alert>}
        {d.possibleDuplicateOf != null && <Alert tone="warning">{c.dup}</Alert>}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold">{t('common.details')}</h2>
            <DefinitionList items={[
              { label: t('donation.quantity'), value: t('donation.available', { qty: formatNumber(d.availableQuantity, lang, 1), unit: tx(`unit.${d.unit}`), total: formatNumber(d.quantity, lang, 1) }) },
              { label: t('form.category'), value: `${tx(`category.${d.category}`)} · ${tx(`diet.${d.diet}`)}` },
              { label: t('donation.preparedAt'), value: formatDateTime(d.preparedAt, lang) },
              { label: t('donation.collectBy'), value: formatDateTime(d.collectBy, lang) },
              { label: t('donation.storage'), value: tx(`storage.${d.storage}`) },
              { label: t('donation.allergens'), value: d.allergens.length ? d.allergens.map((a) => tx(`allergen.${a}`)).join(', ') : t('donation.noAllergens') },
              { label: t('form.pickupAddress'), value: d.pickupAddress },
              { label: t('form.pickupInstructions'), value: d.pickupInstructions },
            ]} />
          </Card>
          <div className="grid content-start gap-6">
            <ReservationsForListing id={d.id} />
            {d.safetyChecks && d.safetyChecks.length > 0 && (
              <Card className="p-5">
                <h2 className="font-semibold">{t('donation.safety')}</h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {d.safetyChecks.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <Badge tone={s.outcome === 'PASS' ? 'green' : s.outcome === 'FAIL' ? 'red' : 'amber'}>{s.outcome}</Badge>
                      <span>{s.message}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
        <Photos d={d} />
      </div>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title={t('donation.cancelListing')}
        footer={<>
          <Button variant="secondary" onClick={() => setCancelOpen(false)}>{t('common.back')}</Button>
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>{t('donation.cancelListing')}</Button>
        </>}>
        <p className="mb-4 text-sm text-muted">{c.cancelBody}</p>
        <TextArea label={t('donation.cancelReason')} optional maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        {cancel.isError && <Alert tone="error" className="mt-4">{cancel.error.message}</Alert>}
      </Modal>
    </>
  )
}
