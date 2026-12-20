import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, Flag, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Alert, Badge, Button, Card, EmptyState, ErrorState, PageHeader, PageSpinner, Pagination, SelectInput, StatusBadge, TextArea, fieldError,
} from '../../components/ui'
import { useI18n } from '../../i18n'
import { ApiError, get, post } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { cx, formatDateTime, relativeTime } from '../../lib/format'
import { safeLink, UNREAD_KEY } from '../../lib/notifications'
import { useToast } from '../../lib/toast'
import { COMPLAINT_CATEGORIES, type Complaint, type Donation, type Notification, type Page } from '../../lib/types'

export function NotificationsPage() {
  const { t, lang } = useI18n()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const q = useQuery({ queryKey: ['notifications', 'list', page], queryFn: () => get<Page<Notification>>('/api/notifications', { page, size: 20 }) })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['notifications', 'list'] })
    qc.invalidateQueries({ queryKey: UNREAD_KEY })
  }
  const readAll = useMutation({ mutationFn: () => post('/api/notifications/read-all'), onSuccess: refresh })
  const readOne = useMutation({ mutationFn: (id: number) => post(`/api/notifications/${id}/read`), onSuccess: refresh })

  const open = (n: Notification) => {
    if (!n.read) readOne.mutate(n.id)
    const link = safeLink(n.link)
    if (link) navigate(link)
  }
  const anyUnread = q.data?.items.some((n) => !n.read)
  return (
    <>
      <PageHeader title={t('notif.title')}
        actions={anyUnread ? <Button variant="secondary" onClick={() => readAll.mutate()} loading={readAll.isPending}><CheckCheck className="size-4" />{t('notif.markAll')}</Button> : undefined} />
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        <EmptyState icon={<Bell className="size-6" />} title={t('notif.empty')} />
      ) : (
        <Card className="p-2">
          <ul className="divide-y divide-line/70">
            {q.data.items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)}
                  className={cx('flex w-full items-start gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors hover:bg-canvas', !n.read && 'bg-brand-50/50')}>
                  <span className={cx('mt-1.5 size-2.5 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand-600')} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={cx('block', !n.read && 'font-semibold')}>{n.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">{n.body}</span>
                  </span>
                  <time className="shrink-0 text-xs text-muted" dateTime={n.createdAt} title={formatDateTime(n.createdAt, lang)}>{relativeTime(n.createdAt, lang)}</time>
                  {!n.read && <span className="sr-only">(unread)</span>}
                </button>
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </Card>
      )}
    </>
  )
}

function NewComplaint({ donationId, onDone }: { donationId: string | null; onDone: () => void }) {
  const { t, tx, pick } = useI18n()
  const qc = useQueryClient()
  const toast = useToast()
  const [category, setCategory] = useState<string>('FOOD_SAFETY')
  const [description, setDescription] = useState('')
  const donation = useQuery({
    queryKey: ['donations', 'detail', donationId], enabled: !!donationId,
    queryFn: () => get<Donation>(`/api/public/donations/${donationId}`),
  })
  const c = pick({ en: { about: 'About the listing', short: 'Please write at least 20 characters.', urgent: 'If someone is unwell, get medical help first.' },
    hi: { about: 'इस लिस्टिंग के बारे में', short: 'कृपया कम से कम 20 अक्षर लिखें।', urgent: 'अगर कोई बीमार है तो पहले चिकित्सा सहायता लें।' } })
  const send = useMutation({
    mutationFn: () => post<Complaint>('/api/complaints', { category, description: description.trim(), donationId: donationId || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['complaints'] })
      toast({ kind: 'success', title: t('complaint.sent') })
      onDone()
    },
  })
  const e = send.error instanceof ApiError ? send.error : null
  const tooShort = description.trim().length > 0 && description.trim().length < 20
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (description.trim().length >= 20) send.mutate()
  }
  return (
    <Card as="section" className="mb-6 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{t('complaint.title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('complaint.sub')}</p>
      <form onSubmit={submit} noValidate className="mt-5 grid gap-5">
        {donationId && (
          <p className="text-sm"><span className="text-muted">{c.about}: </span><span className="font-medium">{donation.data?.title ?? '…'}</span></p>
        )}
        <SelectInput label={t('complaint.category')} value={category} onChange={(ev) => setCategory(ev.target.value)}>
          {COMPLAINT_CATEGORIES.map((x) => <option key={x} value={x}>{tx(`complaint.${x}`)}</option>)}
        </SelectInput>
        {category === 'FOOD_SAFETY' && <Alert tone="warning">{c.urgent}</Alert>}
        <TextArea label={t('complaint.description')} rows={5} maxLength={2000} value={description} onChange={(ev) => setDescription(ev.target.value)}
          hint={t('complaint.descriptionHint')} error={tooShort ? c.short : fieldError(e?.fieldErrors, 'description')} required />
        {e && Object.keys(e.fieldErrors).length === 0 && <Alert tone="error">{e.message}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" loading={send.isPending} disabled={description.trim().length < 20}>{t('complaint.send')}</Button>
          <Button variant="ghost" onClick={onDone}>{t('common.cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}

export function ComplaintsPage() {
  const { t, tx, pick, lang } = useI18n()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useState(0)
  const creating = params.get('new') === '1'
  const donationId = params.get('donationId')
  const q = useQuery({ queryKey: ['complaints', 'mine', page], queryFn: () => get<Page<Complaint>>('/api/complaints/mine', { page, size: 20 }) })
  const c = pick({ en: { resolution: 'Outcome', about: 'About' }, hi: { resolution: 'परिणाम', about: 'विषय' } })
  const close = () => setParams({}, { replace: true })
  return (
    <>
      <PageHeader title={t('complaint.mine')}
        actions={!creating ? <Button variant="secondary" onClick={() => setParams({ new: '1' })}><Plus className="size-4" />{t('complaint.title')}</Button> : undefined} />
      {creating && (user?.emailVerified
        ? <NewComplaint key={donationId ?? 'none'} donationId={donationId} onDone={close} />
        : <Alert tone="warning" className="mb-6">{t('auth.verifyBanner')}</Alert>)}
      {q.isPending ? <PageSpinner /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data.items.length === 0 ? (
        !creating && <EmptyState icon={<Flag className="size-6" />} title={t('complaint.empty')} />
      ) : (
        <>
          <ul className="grid gap-4">
            {q.data.items.map((x) => (
              <Card as="li" key={x.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{tx(`complaint.${x.category}`)}</Badge>
                  <StatusBadge status={x.status} />
                  <span className="text-sm text-muted">{formatDateTime(x.createdAt, lang)}</span>
                </div>
                {(x.donationTitle || x.subjectName) && (
                  <p className="mt-2 text-sm"><span className="text-muted">{c.about}: </span>{[x.donationTitle, x.subjectName].filter(Boolean).join(' · ')}</p>
                )}
                <p className="mt-2 text-sm whitespace-pre-line">{x.description}</p>
                {x.resolution && (
                  <Alert tone={x.status === 'RESOLVED' ? 'success' : 'info'} className="mt-3" title={c.resolution}>{x.resolution}</Alert>
                )}
              </Card>
            ))}
          </ul>
          <Pagination page={page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  )
}
