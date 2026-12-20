import { useQuery } from '@tanstack/react-query'
import { get } from './api'
import type { PublicImpact } from './types'

/** Public impact totals (the server caches them for 5 minutes, so the client does too). */
export function usePublicImpact() {
  return useQuery({ queryKey: ['public', 'impact'], queryFn: () => get<PublicImpact>('/api/public/impact'), staleTime: 300_000 })
}
