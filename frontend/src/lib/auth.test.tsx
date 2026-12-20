import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from '../i18n'
import { homeFor, ME_KEY, RequireAuth, safeNext } from './auth'
import type { Role, User } from './types'

function user(role: Role): User {
  return {
    id: 'u1', email: 'a@example.com', fullName: 'Asha Rao', phone: null, role, status: 'ACTIVE', emailVerified: true,
    city: 'Bengaluru', latitude: null, longitude: null, preferredLanguage: 'en', createdAt: '2026-12-18T00:00:00Z', organization: null,
  }
}

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname + l.search}</p>
}

function renderAt(path: string, me: User | null, roles?: Role[]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  qc.setQueryData(ME_KEY, me)
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initial="en">
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/secret" element={<RequireAuth roles={roles}><p>secret page</p></RequireAuth>} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

describe('RequireAuth', () => {
  it('sends a signed-out visitor to sign in, remembering where they were going', () => {
    renderAt('/secret?tab=2', null)
    expect(screen.getByTestId('where').textContent).toBe('/login?next=%2Fsecret%3Ftab%3D2')
  })

  it('sends a signed-in user without the right role to their own home', () => {
    renderAt('/secret', user('VOLUNTEER'), ['ADMIN'])
    expect(screen.getByTestId('where').textContent).toBe('/dashboard')
  })

  it('sends an admin on a member-only page to /admin', () => {
    renderAt('/secret', user('ADMIN'), ['NGO'])
    expect(screen.getByTestId('where').textContent).toBe('/admin')
  })

  it('shows the page to an allowed role', () => {
    renderAt('/secret', user('NGO'), ['NGO', 'RECIPIENT'])
    expect(screen.getByText('secret page')).toBeInTheDocument()
  })

  it('shows the page to any signed-in user when no roles are given', () => {
    renderAt('/secret', user('RECIPIENT'))
    expect(screen.getByText('secret page')).toBeInTheDocument()
  })
})

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/dashboard/missions?x=1', '/')).toBe('/dashboard/missions?x=1')
  })
  it('refuses anything that could leave the site', () => {
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)']) {
      expect(safeNext(bad, '/dashboard')).toBe('/dashboard')
    }
  })
})

describe('homeFor', () => {
  it('lands admins on /admin and everyone else on /dashboard', () => {
    expect(homeFor('ADMIN')).toBe('/admin')
    for (const r of ['INDIVIDUAL_DONOR', 'BUSINESS_DONOR', 'NGO', 'VOLUNTEER', 'RECIPIENT'] as Role[]) expect(homeFor(r)).toBe('/dashboard')
  })
})
