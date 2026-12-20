import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { get } from './api'
import { useToast } from './toast'
import type { Notification } from './types'

export const UNREAD_KEY = ['notifications', 'unread'] as const

/** Only links inside the app are followed, whatever the server stored. */
export function safeLink(link: string | null | undefined): string | null {
  return link && link.startsWith('/') && !link.startsWith('//') ? link : null
}

export function useUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: UNREAD_KEY,
    queryFn: async () => (await get<{ count: number }>('/api/notifications/unread-count')).count,
    enabled,
    // Polling is the fallback when the WebSocket cannot connect (for example behind a strict proxy).
    refetchInterval: 60_000,
  })
}

/**
 * Keeps one WebSocket open while signed in. Each pushed notification shows a toast and refreshes
 * the lists that might have changed. Reconnects with backoff (1 s, 2 s, 4 s … up to 30 s).
 */
export function useLiveNotifications(enabled: boolean) {
  const qc = useQueryClient()
  const toast = useToast()
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    // VITE_REALTIME=off: the host cannot pass WebSockets through (e.g. Vercel rewrites to the API).
    // The unread count is still polled every 60 s, so notifications arrive, just not instantly.
    if (!enabled || import.meta.env.VITE_REALTIME === 'off') return
    let socket: WebSocket | null = null
    let timer: number | undefined
    let attempt = 0
    let stopped = false

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
      socket = new WebSocket(`${proto}://${window.location.host}/ws/notifications`)
      socket.onopen = () => {
        attempt = 0
        setConnected(true)
      }
      socket.onmessage = (ev) => {
        let msg: { kind?: string; data?: Notification } | null = null
        try {
          msg = JSON.parse(String(ev.data))
        } catch {
          return
        }
        if (msg?.kind !== 'notification' || !msg.data) return
        const n = msg.data
        toast({ kind: 'notice', title: n.title, body: n.body, link: safeLink(n.link) })
        qc.invalidateQueries({ queryKey: ['notifications'] })
        // Most notifications are about a listing, reservation or mission changing state.
        for (const key of ['donations', 'reservations', 'missions', 'dashboard', 'admin']) {
          qc.invalidateQueries({ queryKey: [key] })
        }
      }
      socket.onclose = () => {
        setConnected(false)
        if (stopped) return
        const delay = Math.min(30_000, 1000 * 2 ** attempt++)
        timer = window.setTimeout(connect, delay)
      }
    }

    connect()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      socket?.close()
    }
  }, [enabled, qc, toast])

  return connected
}
