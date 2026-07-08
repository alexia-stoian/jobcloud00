import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { server } from '../../test/setup.ts'
import type { Connection } from '../../api/types.ts'
import {
  MAX_CALLS_PER_DIRECTION,
  fetchConnectionWindow,
  formatZurichCursor,
  zurichWallClockToEpoch,
} from './fetchConnectionWindow.ts'

const CONNECTIONS_URL = 'https://transport.opendata.ch/v1/connections'
const HOUR = 3600

function checkpoint(depTs: number | null, arrTs: number | null) {
  return {
    station: { id: '1', name: 'S', coordinate: null, icon: null },
    departure: depTs === null ? null : new Date(depTs * 1000).toISOString(),
    arrival: arrTs === null ? null : new Date(arrTs * 1000).toISOString(),
    departureTimestamp: depTs,
    arrivalTimestamp: arrTs,
    delay: null,
    platform: null,
  }
}

function makeConn(depEpoch: number, line: string): Connection {
  const arrEpoch = depEpoch + 30 * 60
  return {
    from: checkpoint(depEpoch, null),
    to: checkpoint(null, arrEpoch),
    duration: '00d00:30:00',
    transfers: 0,
    products: ['IC'],
    sections: [
      {
        journey: {
          name: line,
          category: 'IC',
          categoryCode: null,
          number: '1',
          operator: 'SBB',
          to: 'B',
          passList: [],
        },
        walk: null,
        departure: checkpoint(depEpoch, null),
        arrival: checkpoint(null, arrEpoch),
      },
    ],
  }
}

function cursorEpochFromRequest(url: URL): number {
  const date = url.searchParams.get('date') ?? ''
  const time = url.searchParams.get('time') ?? ''
  return zurichWallClockToEpoch(date, time)
}

const ANCHOR_DATE = '2026-07-07'
const ANCHOR_TIME = '10:00'
const ANCHOR_EPOCH = zurichWallClockToEpoch(ANCHOR_DATE, ANCHOR_TIME)

describe('formatZurichCursor', () => {
  it('formats a summer (CEST +02:00) epoch to Zurich wall-clock date/time', () => {
    const epoch = Date.UTC(2026, 6, 7, 8, 0, 0) / 1000 // 08:00 UTC → 10:00 Zurich
    expect(formatZurichCursor(epoch)).toEqual({ date: '2026-07-07', time: '10:00' })
  })

  it('formats a winter (CET +01:00) epoch to Zurich wall-clock date/time', () => {
    const epoch = Date.UTC(2026, 0, 15, 8, 0, 0) / 1000 // 08:00 UTC → 09:00 Zurich
    expect(formatZurichCursor(epoch)).toEqual({ date: '2026-01-15', time: '09:00' })
  })

  it('round-trips with zurichWallClockToEpoch', () => {
    const back = formatZurichCursor(ANCHOR_EPOCH)
    expect(back).toEqual({ date: ANCHOR_DATE, time: ANCHOR_TIME })
  })
})

describe('fetchConnectionWindow', () => {
  it('stitches both directions and de-duplicates the boundary connection', async () => {
    // Hourly universe from anchor-12h to anchor+12h inclusive (25 connections).
    const universe: Connection[] = []
    for (let h = -12; h <= 12; h++) {
      const dep = ANCHOR_EPOCH + h * HOUR
      universe.push(makeConn(dep, `L${dep}`))
    }

    server.use(
      http.get(CONNECTIONS_URL, ({ request }) => {
        const url = new URL(request.url)
        const cursor = cursorEpochFromRequest(url)
        const isArrival = url.searchParams.get('isArrivalTime') === '1'
        const matches = isArrival
          ? universe
              .filter((c) => c.from.departureTimestamp! <= cursor)
              .slice(-16)
          : universe
              .filter((c) => c.from.departureTimestamp! >= cursor)
              .slice(0, 16)
        return HttpResponse.json({ connections: matches })
      }),
    )

    const result = await fetchConnectionWindow({
      from: 'A',
      to: 'B',
      date: ANCHOR_DATE,
      time: ANCHOR_TIME,
    })

    // Full ±12h window, de-duplicated.
    expect(result).toHaveLength(25)
    // The anchor connection is returned by BOTH directions but appears once.
    const anchorHits = result.filter(
      (c) => c.from.departureTimestamp === ANCHOR_EPOCH,
    )
    expect(anchorHits).toHaveLength(1)
    // Coverage on both sides of the anchor.
    expect(result.some((c) => c.from.departureTimestamp! < ANCHOR_EPOCH)).toBe(true)
    expect(result.some((c) => c.from.departureTimestamp! > ANCHOR_EPOCH)).toBe(true)
  })

  it('terminates via the no-new-connections stop condition (never loops)', async () => {
    const fixed = [
      makeConn(ANCHOR_EPOCH, 'A1'),
      makeConn(ANCHOR_EPOCH + HOUR, 'A2'),
      makeConn(ANCHOR_EPOCH + 2 * HOUR, 'A3'),
    ]
    const handler = vi.fn(() => HttpResponse.json({ connections: fixed }))
    server.use(http.get(CONNECTIONS_URL, handler))

    const result = await fetchConnectionWindow({
      from: 'A',
      to: 'B',
      date: ANCHOR_DATE,
      time: ANCHOR_TIME,
    })

    expect(result).toHaveLength(3)
    // Bounded well under the per-direction cap: a couple calls each way.
    expect(handler.mock.calls.length).toBeLessThan(6)
  })

  it('is capped at MAX_CALLS_PER_DIRECTION when pages never reach the bound', async () => {
    let call = 0
    let forwardCalls = 0
    server.use(
      http.get(CONNECTIONS_URL, ({ request }) => {
        const url = new URL(request.url)
        const cursor = cursorEpochFromRequest(url)
        if (url.searchParams.get('isArrivalTime') !== '1') forwardCalls += 1
        // Always-new keys, timestamps barely advance → bound never reached.
        const page: Connection[] = []
        for (let j = 0; j < 16; j++) {
          page.push(makeConn(cursor + j, `call${call}-${j}`))
        }
        call += 1
        return HttpResponse.json({ connections: page })
      }),
    )

    await fetchConnectionWindow({
      from: 'A',
      to: 'B',
      date: ANCHOR_DATE,
      time: ANCHOR_TIME,
    })

    expect(forwardCalls).toBe(MAX_CALLS_PER_DIRECTION)
  })
})
