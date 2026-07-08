import type { Waypoint } from './tripWaypoints.ts'

/** Weather forecast for one waypoint, at the time the traveller is there. */
export interface WaypointWeather {
  name: string
  latitude: number
  longitude: number
  /** Epoch seconds the forecast is for (the moment the traveller is at this stop). */
  timestamp: number | null
  temperatureC: number | null
  weatherCode: number | null
}

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast'

function zurichParts(epochSeconds: number): Intl.DateTimeFormatPart[] {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(epochSeconds * 1000))
}

function partVal(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((p) => p.type === type)?.value ?? ''
}

/** `YYYY-MM-DD` in Europe/Zurich — used for the forecast date range. */
function zurichDate(epochSeconds: number): string {
  const p = zurichParts(epochSeconds)
  return `${partVal(p, 'year')}-${partVal(p, 'month')}-${partVal(p, 'day')}`
}

/** `YYYY-MM-DDTHH:00` in Europe/Zurich, rounded to the nearest hour — matches Open-Meteo `hourly.time`. */
function zurichHourKey(epochSeconds: number): string {
  const p = zurichParts(Math.round(epochSeconds / 3600) * 3600)
  return `${partVal(p, 'year')}-${partVal(p, 'month')}-${partVal(p, 'day')}T${partVal(p, 'hour')}:00`
}

interface HourlyEntry {
  hourly?: {
    time?: string[]
    temperature_2m?: (number | null)[]
    weather_code?: (number | null)[]
  }
}

/**
 * Fetches the weather forecast for every trip waypoint in ONE Open-Meteo request (RESULT-WEATHER),
 * looking up the forecast for the specific hour the traveller is at each stop rather than the current
 * conditions. Open-Meteo accepts comma-separated `latitude`/`longitude` lists and returns a parallel
 * array of per-location results, each with an `hourly` forecast; we pick the hour nearest that stop's
 * timestamp. Free, no API key. Returns `[]` for an empty input. Throws on network or non-2xx
 * responses so the caller (TanStack Query) can surface an error state.
 */
export async function fetchTripWeather(
  waypoints: Waypoint[],
  signal?: AbortSignal,
): Promise<WaypointWeather[]> {
  if (waypoints.length === 0) return []

  const times = waypoints
    .map((w) => w.timestamp)
    .filter((t): t is number => typeof t === 'number')

  const params = new URLSearchParams({
    latitude: waypoints.map((w) => w.latitude.toFixed(4)).join(','),
    longitude: waypoints.map((w) => w.longitude.toFixed(4)).join(','),
    hourly: 'temperature_2m,weather_code',
    timezone: 'Europe/Zurich',
  })
  if (times.length > 0) {
    params.set('start_date', zurichDate(Math.min(...times)))
    params.set('end_date', zurichDate(Math.max(...times)))
  }

  const res = await fetch(`${OPEN_METEO_URL}?${params.toString()}`, signal ? { signal } : {})
  if (!res.ok) {
    throw new Error(`Weather request failed: ${res.status}`)
  }

  const body: unknown = await res.json()
  // A single location comes back as an object; multiple come back as an array.
  const entries = (Array.isArray(body) ? body : [body]) as HourlyEntry[]

  return waypoints.map((w, i) => {
    const hourly = entries[i]?.hourly
    let temperatureC: number | null = null
    let weatherCode: number | null = null

    if (w.timestamp !== null && hourly?.time) {
      const idx = hourly.time.indexOf(zurichHourKey(w.timestamp))
      if (idx !== -1) {
        temperatureC = hourly.temperature_2m?.[idx] ?? null
        weatherCode = hourly.weather_code?.[idx] ?? null
      }
    }

    return {
      name: w.name,
      latitude: w.latitude,
      longitude: w.longitude,
      timestamp: w.timestamp,
      temperatureC,
      weatherCode,
    }
  })
}
