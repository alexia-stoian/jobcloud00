import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/setup.ts'
import { fetchTripWeather } from './fetchWeather.ts'
import type { Waypoint } from './tripWaypoints.ts'

const URL = 'https://api.open-meteo.com/v1/forecast'

// 2026-07-08 14:00 Europe/Zurich (CEST, UTC+2) → 12:00 UTC.
const T_14 = Math.floor(globalThis.Date.UTC(2026, 6, 8, 12, 0, 0) / 1000)
const T_15 = T_14 + 3600

const WAYPOINTS: Waypoint[] = [
  { name: 'Bern', latitude: 46.95, longitude: 7.44, timestamp: T_14 },
  { name: 'Zürich HB', latitude: 47.38, longitude: 8.54, timestamp: T_15 },
]

const HOURS = ['2026-07-08T13:00', '2026-07-08T14:00', '2026-07-08T15:00']

describe('fetchTripWeather', () => {
  it('returns [] without calling the network for no waypoints', async () => {
    const result = await fetchTripWeather([])
    expect(result).toEqual([])
  })

  it('picks the forecast hour matching each waypoint arrival time', async () => {
    server.use(
      http.get(URL, () =>
        HttpResponse.json([
          {
            hourly: {
              time: HOURS,
              temperature_2m: [20, 21.4, 22],
              weather_code: [1, 0, 2],
            },
          },
          {
            hourly: {
              time: HOURS,
              temperature_2m: [17, 18, 18.9],
              weather_code: [3, 61, 63],
            },
          },
        ]),
      ),
    )
    const result = await fetchTripWeather(WAYPOINTS)
    expect(result).toEqual([
      {
        name: 'Bern',
        latitude: 46.95,
        longitude: 7.44,
        timestamp: T_14,
        temperatureC: 21.4, // 14:00
        weatherCode: 0,
      },
      {
        name: 'Zürich HB',
        latitude: 47.38,
        longitude: 8.54,
        timestamp: T_15,
        temperatureC: 18.9, // 15:00
        weatherCode: 63,
      },
    ])
  })

  it('handles a single-location object response', async () => {
    server.use(
      http.get(URL, () =>
        HttpResponse.json({
          hourly: { time: HOURS, temperature_2m: [11, 12, 13], weather_code: [2, 3, 1] },
        }),
      ),
    )
    const result = await fetchTripWeather([WAYPOINTS[0]!])
    expect(result).toEqual([
      {
        name: 'Bern',
        latitude: 46.95,
        longitude: 7.44,
        timestamp: T_14,
        temperatureC: 12.0,
        weatherCode: 3,
      },
    ])
  })

  it('requests an hourly forecast for the trip date range with comma-separated coordinates', async () => {
    let seen: URL | null = null
    server.use(
      http.get(URL, ({ request }) => {
        seen = new globalThis.URL(request.url)
        return HttpResponse.json([
          { hourly: { time: HOURS, temperature_2m: [1, 1, 1], weather_code: [0, 0, 0] } },
          { hourly: { time: HOURS, temperature_2m: [2, 2, 2], weather_code: [0, 0, 0] } },
        ])
      }),
    )
    await fetchTripWeather(WAYPOINTS)
    expect(seen!.searchParams.get('latitude')).toBe('46.9500,47.3800')
    expect(seen!.searchParams.get('longitude')).toBe('7.4400,8.5400')
    expect(seen!.searchParams.get('hourly')).toBe('temperature_2m,weather_code')
    expect(seen!.searchParams.get('start_date')).toBe('2026-07-08')
    expect(seen!.searchParams.get('end_date')).toBe('2026-07-08')
  })

  it('throws on a non-2xx response', async () => {
    server.use(http.get(URL, () => new HttpResponse(null, { status: 500 })))
    await expect(fetchTripWeather(WAYPOINTS)).rejects.toThrow()
  })

  it('defaults to null when the matching hour is missing', async () => {
    server.use(
      http.get(URL, () =>
        HttpResponse.json([
          { hourly: { time: ['2026-07-08T09:00'], temperature_2m: [9], weather_code: [0] } },
        ]),
      ),
    )
    const result = await fetchTripWeather([WAYPOINTS[0]!])
    expect(result[0]).toMatchObject({ temperatureC: null, weatherCode: null })
  })
})
