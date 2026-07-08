import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/setup.ts'
import { fetchTripWeather } from './fetchWeather.ts'
import type { Waypoint } from './tripWaypoints.ts'

const URL = 'https://api.open-meteo.com/v1/forecast'

const WAYPOINTS: Waypoint[] = [
  { name: 'Bern', latitude: 46.95, longitude: 7.44 },
  { name: 'Zürich HB', latitude: 47.38, longitude: 8.54 },
]

describe('fetchTripWeather', () => {
  it('returns [] without calling the network for no waypoints', async () => {
    const result = await fetchTripWeather([])
    expect(result).toEqual([])
  })

  it('maps a multi-location array response to per-waypoint weather', async () => {
    server.use(
      http.get(URL, () =>
        HttpResponse.json([
          { current: { temperature_2m: 21.4, weather_code: 0 } },
          { current: { temperature_2m: 18.9, weather_code: 61 } },
        ]),
      ),
    )
    const result = await fetchTripWeather(WAYPOINTS)
    expect(result).toEqual([
      {
        name: 'Bern',
        latitude: 46.95,
        longitude: 7.44,
        temperatureC: 21.4,
        weatherCode: 0,
      },
      {
        name: 'Zürich HB',
        latitude: 47.38,
        longitude: 8.54,
        temperatureC: 18.9,
        weatherCode: 61,
      },
    ])
  })

  it('handles a single-location object response', async () => {
    server.use(
      http.get(URL, () =>
        HttpResponse.json({ current: { temperature_2m: 12.0, weather_code: 3 } }),
      ),
    )
    const result = await fetchTripWeather([WAYPOINTS[0]!])
    expect(result).toEqual([
      {
        name: 'Bern',
        latitude: 46.95,
        longitude: 7.44,
        temperatureC: 12.0,
        weatherCode: 3,
      },
    ])
  })

  it('sends comma-separated coordinates in one request', async () => {
    let seen: URL | null = null
    server.use(
      http.get(URL, ({ request }) => {
        seen = new globalThis.URL(request.url)
        return HttpResponse.json([
          { current: { temperature_2m: 1, weather_code: 0 } },
          { current: { temperature_2m: 2, weather_code: 0 } },
        ])
      }),
    )
    await fetchTripWeather(WAYPOINTS)
    expect(seen!.searchParams.get('latitude')).toBe('46.9500,47.3800')
    expect(seen!.searchParams.get('longitude')).toBe('7.4400,8.5400')
  })

  it('throws on a non-2xx response', async () => {
    server.use(http.get(URL, () => new HttpResponse(null, { status: 500 })))
    await expect(fetchTripWeather(WAYPOINTS)).rejects.toThrow()
  })

  it('defaults missing fields to null', async () => {
    server.use(http.get(URL, () => HttpResponse.json([{ current: {} }])))
    const result = await fetchTripWeather([WAYPOINTS[0]!])
    expect(result[0]).toMatchObject({ temperatureC: null, weatherCode: null })
  })
})
