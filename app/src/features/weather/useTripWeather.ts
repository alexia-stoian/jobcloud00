import { useQuery } from '@tanstack/react-query'
import type { Connection } from '../../api/types.ts'
import { tripWeatherWaypoints } from './tripWaypoints.ts'
import { fetchTripWeather } from './fetchWeather.ts'

/**
 * TanStack Query hook fetching current weather for a trip's main waypoints (RESULT-WEATHER).
 * Keys on the rounded waypoint coordinates so identical trips share one cache entry and no
 * redundant Open-Meteo calls are made. Disabled until `enabled` is true (the panel is opened)
 * so weather is only fetched on demand.
 */
export function useTripWeather(connection: Connection, enabled: boolean) {
  const waypoints = tripWeatherWaypoints(connection)
  const key = waypoints
    .map((w) => `${w.latitude.toFixed(3)},${w.longitude.toFixed(3)}@${w.timestamp ?? '?'}`)
    .join('|')

  return useQuery({
    queryKey: ['trip-weather', key],
    queryFn: ({ signal }) => fetchTripWeather(waypoints, signal),
    enabled: enabled && waypoints.length > 0,
    staleTime: 10 * 60 * 1000,
  })
}
