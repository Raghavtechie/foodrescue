// Queries shared by the signed-in dashboard screens. Keys start with the prefixes that
// useLiveNotifications invalidates ('donations', 'reservations', 'missions', 'dashboard', 'notifications'),
// so pushed notifications refresh these lists without extra code.
import { useQuery } from '@tanstack/react-query'
import { api, get } from './api'
import type { Donation, MyDashboard, Organization, VerificationDocument, VolunteerProfile } from './types'

export const useMyDashboard = () =>
  useQuery({ queryKey: ['dashboard', 'me'], queryFn: () => get<MyDashboard>('/api/analytics/me'), staleTime: 60_000 })

export const useMyOrganization = (enabled: boolean) =>
  useQuery({ queryKey: ['dashboard', 'organization'], queryFn: () => get<Organization>('/api/organizations/mine'), enabled })

export const useVolunteerProfile = (enabled: boolean) =>
  useQuery({ queryKey: ['dashboard', 'volunteer'], queryFn: () => get<VolunteerProfile>('/api/volunteers/me'), enabled })

export const useMyDocuments = (enabled: boolean) =>
  useQuery({ queryKey: ['dashboard', 'documents'], queryFn: () => get<VerificationDocument[]>('/api/verification/documents'), enabled })

/** Multipart upload (photos, documents). The browser sets the multipart boundary itself. */
export function upload<T>(path: string, fields: Record<string, string | Blob>): Promise<T> {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  return api<T>(path, { method: 'POST', body: form })
}

/** Image URLs end in the stored file name, which the delete endpoint takes. */
export function imageName(url: string): string {
  return decodeURIComponent(url.split('?')[0].split('/').pop() ?? '')
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

const ACTIVE_LISTING = ['PENDING_REVIEW', 'AVAILABLE', 'FULLY_RESERVED']
/** Listings that can still be collected (or are waiting for review). */
export const isActiveListing = (d: Donation) => ACTIVE_LISTING.includes(d.status)
