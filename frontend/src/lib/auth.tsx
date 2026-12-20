import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { get, post } from './api'
import type { Role, User } from './types'
import { PageSpinner } from '../components/ui'

export const ME_KEY = ['auth', 'me'] as const

/** The signed-in user, or null. `/api/auth/me` answers 200 with {user: null} when signed out. */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    // The backend omits null fields, so signed out arrives as {} rather than {user: null}.
    queryFn: async () => (await get<{ user?: User | null }>('/api/auth/me')).user ?? null,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useAuth() {
  const me = useMe()
  return { user: me.data ?? null, loading: me.isPending, refetch: me.refetch }
}

export function useSignOut() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post<void>('/api/auth/logout'),
    onSettled: () => {
      // Drop every cached private response, then mark the user as signed out.
      qc.clear()
      qc.setQueryData(ME_KEY, null)
    },
  })
}

/** After sign-in or registration: store the user so the app switches state without another request. */
export function useSetMe() {
  const qc = useQueryClient()
  return (user: User | null) => {
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'public' })
    qc.setQueryData(ME_KEY, user)
  }
}

/** Where each role lands after signing in. */
export function homeFor(role: Role): string {
  return role === 'ADMIN' ? '/admin' : '/dashboard'
}

export function RequireAuth({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageSpinner />
  if (!user) {
    const next = location.pathname + location.search
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return <>{children}</>
}

/** Only allows same-site relative paths, so `?next=` cannot send people to another website. */
export function safeNext(next: string | null, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  return next
}
