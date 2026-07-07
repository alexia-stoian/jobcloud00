import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { connections } from './connections.ts'
import { server } from '../test/setup.ts'

const BASE = 'https://transport.opendata.ch/v1'

const station = (name: string) => ({
  id: '1',
  name,
  coordinate: { type: 'WGS84', x: 0, y: 0 },
})

const checkpoint = (name: string) => ({
  station: station(name),
  departure: '2026-07-07T08:00:00+0200',
  arrival: null,
  departureTimestamp: 1_780_000_000,
  arrivalTimestamp: null,
  delay: null,
  platform: '3',
})

const connectionFixture = {
  from: checkpoint('Bern'),
  to: checkpoint('Zürich HB'),
  duration: '00d00:58:00',
  transfers: 0,
  products: ['IC'],
  sections: [
    {
      journey: {
        name: 'IC 1',
        category: 'IC',
        number: '1',
        operator: 'SBB',
        to: 'Zürich HB',
        passList: [],
      },
      walk: null,
      departure: checkpoint('Bern'),
      arrival: checkpoint('Zürich HB'),
    },
  ],
}

describe('connections()', () => {
  it('returns a typed Connection[] and forwards encoded params', async () => {
    let seenUrl = ''
    server.use(
      http.get(`${BASE}/connections`, ({ request: req }) => {
        seenUrl = req.url
        return HttpResponse.json({
          from: station('Bern'),
          to: station('Zürich HB'),
          connections: [connectionFixture],
        })
      }),
    )

    const result = await connections({
      from: 'Bern',
      to: 'Zürich HB',
      date: '2026-07-07',
      time: '08:00',
    })

    expect(result).toHaveLength(1)
    expect(result[0]?.sections[0]?.journey?.category).toBe('IC')
    expect(seenUrl).toContain('from=Bern')
    expect(seenUrl).toContain('to=Z%C3%BCrich%20HB')
  })

  it('forwards isArrivalTime=1 for Arrive-by searches', async () => {
    let seenUrl = ''
    server.use(
      http.get(`${BASE}/connections`, ({ request: req }) => {
        seenUrl = req.url
        return HttpResponse.json({ connections: [] })
      }),
    )

    const result = await connections({
      from: 'Bern',
      to: 'Genève',
      isArrivalTime: 1,
    })

    expect(result).toEqual([])
    expect(seenUrl).toContain('isArrivalTime=1')
  })
})
