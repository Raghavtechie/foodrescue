import { useQuery } from '@tanstack/react-query'
import { ApiError, get } from './api'
import type { PublicImpact } from './types'

export type DemoRole = 'BUSINESS_DONOR' | 'INDIVIDUAL_DONOR' | 'NGO' | 'VOLUNTEER' | 'RECIPIENT' | 'ADMIN'
export interface PublicConfig {
  demoMode?: boolean
  demoAccounts?: { role: DemoRole; name: string }[]
}

/** Whether this server is the public demo (DEMO_MODE=true) and which sample accounts it offers. */
export function usePublicConfig() {
  return useQuery({
    queryKey: ['public', 'config'],
    queryFn: () => get<PublicConfig>('/api/public/config'),
    staleTime: Infinity,
    // Free hosting can take minutes to start a sleeping server, so keep trying (see ServerWaking).
    retry: (count, err) => count < 120 && err instanceof ApiError && (err.status === 0 || err.status >= 500),
    retryDelay: 5_000,
  })
}

/** Public impact totals (the server caches them for 5 minutes, so the client does too). */
export function usePublicImpact() {
  return useQuery({ queryKey: ['public', 'impact'], queryFn: () => get<PublicImpact>('/api/public/impact'), staleTime: 300_000 })
}
