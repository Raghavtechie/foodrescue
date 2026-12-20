import L from 'leaflet'
import { useEffect, useMemo, type ReactNode } from 'react'
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { cx } from '../lib/format'

export const INDIA_CENTER: [number, number] = [22.5, 79]

export type MarkerTone = 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'gray'
export type MapMarker = {
  id: string
  lat: number
  lng: number
  tone?: MarkerTone
  title: string
  popup?: ReactNode
  /** An approximate location is drawn as a soft circle instead of a pin. */
  approximate?: boolean
}

const toneColor: Record<MarkerTone, string> = {
  green: '#157e4e', amber: '#d97706', red: '#dc2626', blue: '#0284c7', violet: '#7c3aed', gray: '#6b7280',
}

const iconCache = new Map<string, L.DivIcon>()
function pinIcon(tone: MarkerTone) {
  let icon = iconCache.get(tone)
  if (!icon) {
    const c = toneColor[tone]
    icon = L.divIcon({
      className: 'fr-marker',
      iconSize: [28, 36],
      iconAnchor: [14, 34],
      popupAnchor: [0, -30],
      html: `<svg width="28" height="36" viewBox="0 0 28 36" aria-hidden="true"><path d="M14 35s11-11.2 11-20A11 11 0 0 0 3 15c0 8.8 11 20 11 20z" fill="${c}" stroke="#fff" stroke-width="2"/><circle cx="14" cy="15" r="4.2" fill="#fff"/></svg>`,
    })
    iconCache.set(tone, icon)
  }
  return icon
}

function FitBounds({ markers, center }: { markers: MapMarker[]; center?: [number, number] | null }) {
  const map = useMap()
  const key = markers.map((m) => m.id).join(',')
  useEffect(() => {
    const pts: [number, number][] = markers.map((m) => [m.lat, m.lng])
    if (center) pts.push(center)
    if (pts.length === 0) return
    if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 13))
    else map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 14 })
    // Refit only when the set of markers changes, not when the parent re-renders.
  }, [key, center?.[0], center?.[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) })
  return null
}

/** Re-renders tiles after the container changes size (tabs, dialogs, responsive layout). */
function InvalidateOnResize() {
  const map = useMap()
  useEffect(() => {
    const el = map.getContainer()
    const ro = new ResizeObserver(() => map.invalidateSize())
    ro.observe(el)
    return () => ro.disconnect()
  }, [map])
  return null
}

export function MapView({ markers = [], center, radiusKm, picked, onPick, className, fit = true, zoom }: {
  markers?: MapMarker[]
  center?: [number, number] | null
  radiusKm?: number | null
  picked?: [number, number] | null
  onPick?: (lat: number, lng: number) => void
  className?: string
  fit?: boolean
  zoom?: number
}) {
  const start = useMemo<[number, number]>(() => picked ?? center ?? (markers[0] ? [markers[0].lat, markers[0].lng] : INDIA_CENTER), []) // eslint-disable-line react-hooks/exhaustive-deps
  const startZoom = zoom ?? (picked || center || markers.length ? 12 : 5)

  return (
    <div className={cx('overflow-hidden rounded-card ring-1 ring-line', className)}>
      <MapContainer center={start} zoom={startZoom} scrollWheelZoom={false} className="size-full min-h-64">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <InvalidateOnResize />
        {fit && <FitBounds markers={markers} center={picked ?? center} />}
        {onPick && <ClickToPick onPick={onPick} />}
        {center && radiusKm ? (
          <Circle center={center} radius={radiusKm * 1000} pathOptions={{ color: '#229c61', weight: 1, fillOpacity: 0.05 }} />
        ) : null}
        {picked && <Marker position={picked} icon={pinIcon('green')} />}
        {markers.map((m) =>
          m.approximate ? (
            <Circle key={m.id} center={[m.lat, m.lng]} radius={600}
              pathOptions={{ color: toneColor[m.tone ?? 'green'], weight: 2, fillOpacity: 0.25 }}>
              {m.popup && <Popup>{m.popup}</Popup>}
            </Circle>
          ) : (
            <Marker key={m.id} position={[m.lat, m.lng]} icon={pinIcon(m.tone ?? 'green')} title={m.title} alt={m.title}>
              {m.popup && <Popup>{m.popup}</Popup>}
            </Marker>
          ),
        )}
      </MapContainer>
    </div>
  )
}

export function urgencyTone(urgency: string): MarkerTone {
  return urgency === 'CRITICAL' ? 'red' : urgency === 'HIGH' ? 'amber' : 'green'
}
