import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import type { AdminOverview, QueueSummary } from '../../lib/types'
import { AdminQueuesPage } from './AdminPages'

const queues: QueueSummary = {
  organizationsPending: 3, volunteersPending: 0, donationsPendingReview: 5, complaintsOpen: 1, complaintsInReview: 0, usersSuspended: 2,
}
const empty = { deliveries: 0, kg: 0, meals: 0, donors: 0, recipients: 0 }
const overview: AdminOverview = {
  impact: { allTime: empty, last30Days: empty, byCategory: [], weekly: [] },
  usersByRole: {}, donationsByStatus: {}, missionsByStatus: {},
  activeDonors30Days: 4, activeVolunteers30Days: 7, fulfilmentRate30Days: 0.8, expiryRate30Days: null, avgMinutesAssignToCollect30Days: 25,
  methodology: 'test',
}

afterEach(() => vi.unstubAllGlobals())

function renderPage() {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = url.startsWith('/api/admin/queues') ? queues : url.startsWith('/api/admin/analytics/overview') ? overview : null
    return new Response(JSON.stringify(body), { status: body ? 200 : 404 })
  }))
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initial="en">
        <MemoryRouter><AdminQueuesPage /></MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

describe('AdminQueuesPage', () => {
  it('shows each queue count linking to its screen', async () => {
    renderPage()
    const listings = await screen.findByRole('link', { name: /Listings to review/ })
    expect(listings).toHaveAttribute('href', '/admin/listings')
    expect(listings).toHaveTextContent('5')
    expect(screen.getByRole('link', { name: /Organizations to verify/ })).toHaveTextContent('3')
    expect(screen.getByRole('link', { name: /Suspended accounts/ })).toHaveAttribute('href', '/admin/users?status=SUSPENDED')
    expect(screen.getByRole('link', { name: /Reports in review/ })).toHaveAttribute('href', '/admin/complaints?status=IN_REVIEW')
  })

  it('shows 30-day health figures, with a dash for unknown rates', async () => {
    renderPage()
    expect(await screen.findByText('80%')).toBeInTheDocument()
    expect(screen.getByText('–')).toBeInTheDocument()
    expect(screen.getByText('25')).toBeInTheDocument()
    expect(screen.getByText('4 / 7')).toBeInTheDocument()
  })
})
