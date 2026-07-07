import { request } from './client.ts'
import { LocationsResponseSchema, type Station } from './types.ts'

/**
 * Autocomplete station search against /v1/locations (D-05). Returns typed
 * Station[] validated by Zod. Direct browser call — no backend/proxy (CORS open).
 */
export async function locations(query: string): Promise<Station[]> {
  const data = await request(
    '/locations',
    { query, type: 'station' },
    LocationsResponseSchema,
  )
  return data.stations
}
