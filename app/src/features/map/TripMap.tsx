import { useEffect } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap } from 'react-leaflet'
import { LatLngBounds } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Connection } from '../../api/types.ts'
import { tripPolyline, type LatLng } from './tripGeometry.ts'

/** Geographic centre of Switzerland — the fallback view when a route has no coordinates. */
const SWITZERLAND_CENTER: LatLng = [46.8, 8.23]
const SWITZERLAND_ZOOM = 7

/**
 * Imperatively fits the Leaflet viewport to the route on every geometry change (RESULT-MAP).
 * A multi-point route fits its bounds with padding (short trips zoom in, long trips zoom out);
 * a single-point route centres at street zoom. Renders nothing.
 */
function FitToRoute({ points }: { points: LatLng[] }) {
  const map = useMap()

  useEffect(() => {
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0]!, 13)
      return
    }
    const bounds = new LatLngBounds(points)
    map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 })
  }, [map, points])

  return null
}

export interface TripMapProps {
  connection: Connection
}

/**
 * Renders a Switzerland map with the selected trip drawn as a red polyline and start/end markers
 * (RESULT-MAP). The viewport auto-fits the route so short trips are zoomed in. When the connection
 * carries no usable coordinates it shows the whole country with a gentle notice. Isolated Phase 6
 * feature — safe to delete without touching the rest of the app.
 */
export function TripMap({ connection }: TripMapProps) {
  const points = tripPolyline(connection)
  const start = points[0]
  const end = points[points.length - 1]

  return (
    <div className="relative overflow-hidden rounded-lg border border-slate-200">
      <MapContainer
        center={SWITZERLAND_CENTER}
        zoom={SWITZERLAND_ZOOM}
        scrollWheelZoom
        style={{ height: 360, width: '100%' }}
        aria-label="Map of the selected trip"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {points.length >= 2 && (
          <Polyline positions={points} pathOptions={{ color: '#EB0000', weight: 4 }} />
        )}
        {start && (
          <CircleMarker
            center={start}
            radius={6}
            pathOptions={{ color: '#EB0000', fillColor: '#ffffff', fillOpacity: 1, weight: 3 }}
          />
        )}
        {end && !(start && end[0] === start[0] && end[1] === start[1]) && (
          <CircleMarker
            center={end}
            radius={6}
            pathOptions={{ color: '#EB0000', fillColor: '#EB0000', fillOpacity: 1, weight: 3 }}
          />
        )}
        <FitToRoute points={points} />
      </MapContainer>

      {points.length === 0 && (
        <p className="absolute inset-x-0 bottom-0 bg-white/90 p-2 text-center text-[14px] text-slate-500">
          Route geometry isn't available for this trip.
        </p>
      )}
    </div>
  )
}
