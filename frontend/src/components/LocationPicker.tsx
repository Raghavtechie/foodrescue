import { LocateFixed } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useI18n } from '../i18n'
import { MapView } from './MapView'
import { Button } from './ui'

export type LatLng = { lat: number; lng: number }

/** Browser geolocation, wrapped as a promise with a timeout. */
export function useGeolocation() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t } = useI18n()
  const locate = useCallback(
    () =>
      new Promise<LatLng | null>((resolve) => {
        if (!('geolocation' in navigator)) {
          setError(t('common.locationDenied'))
          resolve(null)
          return
        }
        setLoading(true)
        setError(null)
        navigator.geolocation.getCurrentPosition(
          (p) => {
            setLoading(false)
            resolve({ lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) })
          },
          () => {
            setLoading(false)
            setError(t('common.locationDenied'))
            resolve(null)
          },
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
        )
      }),
    [t],
  )
  return { locate, loading, error }
}

export function LocationPicker({ value, onChange, label, hint, error }: {
  value: LatLng | null
  onChange: (v: LatLng) => void
  label: string
  hint?: string
  error?: string | null
}) {
  const { t } = useI18n()
  const geo = useGeolocation()
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      {hint && <p className="mb-2 text-sm text-muted">{hint}</p>}
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" loading={geo.loading} onClick={async () => { const p = await geo.locate(); if (p) onChange(p) }}>
          <LocateFixed className="size-4" />
          {geo.loading ? t('common.locating') : t('common.useMyLocation')}
        </Button>
        <span className="text-sm text-muted">
          {value ? `${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}` : t('common.pickOnMap')}
        </span>
      </div>
      <MapView className="h-64" picked={value ? [value.lat, value.lng] : null} onPick={(lat, lng) => onChange({ lat, lng })} />
      {(geo.error || error) && <p className="mt-1.5 text-sm text-red-600">{error ?? geo.error}</p>}
    </fieldset>
  )
}
