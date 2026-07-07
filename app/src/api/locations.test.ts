import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { locations } from './locations.ts'
import { server } from '../test/setup.ts'

const BASE = 'https://transport.opendata.ch/v1'

const stationFixture = {
  id: '8503000',
  name: 'Zürich HB',
  coordinate: { type: 'WGS84', x: 47.377847, y: 8.540502 },
  icon: 'train',
}

describe('locations()', () => {
  it('returns a typed Station[] and encodes the query param', async () => {
    let seenUrl = ''
    server.use(
      http.get(`${BASE}/locations`, ({ request: req }) => {
        seenUrl = req.url
        return HttpResponse.json({ stations: [stationFixture] })
      }),
    )

    const result = await locations('Zür')

    expect(result).toHaveLength(1)
    expect(result[0]?.name).toBe('Zürich HB')
    expect(seenUrl).toContain('query=Z%C3%BCr')
    expect(seenUrl).toContain('type=station')
  })

  it('defaults missing stations to an empty array', async () => {
    server.use(http.get(`${BASE}/locations`, () => HttpResponse.json({})))
    const result = await locations('nowhere')
    expect(result).toEqual([])
  })
})
