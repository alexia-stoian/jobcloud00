import type { Waypoint } from './tripWaypoints.ts'

/** Current-weather result for one waypoint. */
export interface WaypointWeather {
  name: string
  latitude: number
  longitude: number
  temperatureC: number | null
  weatherCode: number | null
}

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast'

/**
 * Fetches current weather for every trip waypoint in ONE Open-Meteo request (RESULT-WEATHER).
 * Open-Meteo accepts comma-separated `latitude`/`longitude` lists and returns a parallel array of
 * per-location results. Free, no API key. Returns `[]` for an empty input. Throws on network or
 * non-2xx responses so the caller (TanStack Query) can surface an error state.
 */
export async function fetchTripWeather(
  waypoints: Waypoint[],
  signal?: AbortSignal,
): Promise<WaypointWeather[]> {
  if (waypoints.length === 0) return []

  const params = new URLSearchParams({
    latitude: waypoints.map((w) => w.latitude.toFixed(4)).join(','),
    longitude: waypoints.map((w) => w.longitude.toFixed(4)).join(','),
    current: 'temperature_2m,weather_code',
    timezone: 'Europe/Zurich',
  })

  const res = await fetch(`${OPEN_METEO_URL}?${params.toString()}`, signal ? { signal } : {})
  if (!res.ok) {
    throw new Error(`Weather request failed: ${res.status}`)
  }

  const body: unknown = await res.json()
  // A single location comes back as an object; multiple come back as an array.
  const entries = Array.isArray(body) ? body : [body]

  return waypoints.map((w, i) => {
    const entry = entries[i] as
      | { current?: { temperature_2m?: number | null; weather_code?: number | null } }
      | undefined
    return {
      name: w.name,
      latitude: w.latitude,
      longitude: w.longitude,
      temperatureC: entry?.current?.temperature_2m ?? null,
      weatherCode: entry?.current?.weather_code ?? null,
    }
  })
}
