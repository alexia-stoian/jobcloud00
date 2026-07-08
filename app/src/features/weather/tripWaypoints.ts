import type { Checkpoint, Connection } from '../../api/types.ts'

/** A named place along the trip with WGS84 coordinates, used to look up weather. */
export interface Waypoint {
  /** Station name (best-effort; falls back to "Stop"). */
  name: string
  latitude: number
  longitude: number
  /**
   * Epoch seconds the traveller is at this stop — the boarding (departure) time for each mode,
   * or the arrival time for the trip's destination. Used to fetch the forecast for that moment.
   */
  timestamp: number | null
}

/**
 * The transport.opendata.ch coordinate object stores WGS84 latitude in `x`, longitude in `y`.
 * Returns `null` when either component is missing or out of range.
 */
function coordOf(checkpoint: Checkpoint | null | undefined): { lat: number; lng: number } | null {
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
  return { lat, lng }
}

/** Rounded key so two waypoints at (near) the same place de-duplicate. */
function keyOf(w: Waypoint): string {
  return `${w.latitude.toFixed(3)},${w.longitude.toFixed(3)}`
}

/**
 * The "main parts" of a trip for weather (RESULT-WEATHER): the departure station of each
 * transport mode the traveller boards — i.e. the departure of every non-walk section (each
 * mode change). The trip's final arrival is appended so the destination city is included too.
 * Each waypoint carries the time the traveller is at that stop (boarding time, or arrival time
 * for the destination) so the forecast can be looked up for that moment. Waypoints without
 * coordinates are skipped and consecutive duplicates are collapsed.
 */
export function tripWeatherWaypoints(connection: Connection): Waypoint[] {
  const out: Waypoint[] = []
  const seen = new Set<string>()

  const push = (checkpoint: Checkpoint | null | undefined, timestamp: number | null) => {
    const coord = coordOf(checkpoint)
    if (!coord) return
    const w: Waypoint = {
      name: checkpoint?.station?.name ?? 'Stop',
      latitude: coord.lat,
      longitude: coord.lng,
      timestamp,
    }
    const k = keyOf(w)
    if (seen.has(k)) return
    seen.add(k)
    out.push(w)
  }

  for (const section of connection.sections) {
    // Only boarded transport counts as a "mode" — walk legs are skipped.
    if (section.walk || !section.journey) continue
    push(section.departure, section.departure.departureTimestamp)
  }

  push(connection.to, connection.to.arrivalTimestamp)

  return out
}
