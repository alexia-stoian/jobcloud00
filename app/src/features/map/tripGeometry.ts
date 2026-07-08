import type { Checkpoint, Connection } from '../../api/types.ts'

/** A `[latitude, longitude]` pair (Leaflet's LatLngTuple order). */
export type LatLng = [number, number]

/**
 * The transport.opendata.ch coordinate object stores WGS84 latitude in `x` and longitude in `y`
 * (verified live). Returns a valid {@link LatLng} or `null` when either component is missing or
 * out of range.
 */
function coordOf(checkpoint: Checkpoint | null | undefined): LatLng | null {
  const c = checkpoint?.station?.coordinate
  if (!c) return null
  const lat = c.x
  const lng = c.y
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    (lat === 0 && lng === 0) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return null
  }
  return [lat, lng]
}

/** True when two points are (near) identical — used to drop consecutive duplicate stops. */
function samePoint(a: LatLng, b: LatLng): boolean {
  return Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6
}

/**
 * Builds the ordered list of `[lat, lng]` points that trace a connection's route (RESULT-MAP).
 *
 * Walks every section in order. For a transit section it uses the intermediate `passList` stops
 * when present (a faithful line), otherwise the section's departure→arrival endpoints. Walk
 * sections contribute their departure→arrival endpoints. Consecutive duplicate points are
 * collapsed so section joins don't create zero-length segments. Points without valid coordinates
 * are skipped. Returns `[]` when nothing usable is found.
 */
export function tripPolyline(connection: Connection): LatLng[] {
  const points: LatLng[] = []

  const push = (p: LatLng | null) => {
    if (!p) return
    const last = points[points.length - 1]
    if (last && samePoint(last, p)) return
    points.push(p)
  }

  push(coordOf(connection.from))

  for (const section of connection.sections) {
    push(coordOf(section.departure))
    const passList = section.journey?.passList ?? []
    for (const stop of passList) {
      push(coordOf(stop))
    }
    push(coordOf(section.arrival))
  }

  push(coordOf(connection.to))

  return points
}
