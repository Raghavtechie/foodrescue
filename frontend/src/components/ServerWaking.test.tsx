import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { get } from '../lib/api'
import { ServerWaking } from './ServerWaking'

let awake = false

beforeEach(() => {
  vi.useFakeTimers()
  awake = false
  vi.stubGlobal('fetch', vi.fn(async () => (awake ? new Response('{"demoMode":true}') : new Response('', { status: 502 }))))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function Other() {
  const q = useQuery({ queryKey: ['other'], queryFn: () => get('/api/other'), retry: false })
  return <p>other: {q.status}</p>
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider><ServerWaking /><Other /></I18nProvider>
    </QueryClientProvider>,
  )
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

it('explains the wait, then recovers and reloads failed requests by itself', async () => {
  show()
  await wait(1_000)
  expect(screen.queryByRole('status')).toBeNull()
  await wait(60_000)
  expect(screen.getByRole('status').textContent).toContain('waking up')
  expect(screen.getByText('other: error')).toBeTruthy()

  awake = true
  await wait(6_000)
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.getByText('other: success')).toBeTruthy()
})

it('shows nothing when the server answers quickly', async () => {
  awake = true
  show()
  await wait(10_000)
  expect(screen.queryByRole('status')).toBeNull()
})
