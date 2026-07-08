import { describe, expect, it } from 'vitest'
import type { Connection } from '../../api/types.ts'
import { connectionKey } from './connectionKey.ts'

function checkpoint(depTs: number | null, arrTs: number | null) {
  return {
    station: { id: '1', name: 'S', coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp: depTs,
    arrivalTimestamp: arrTs,
    delay: null,
    platform: null,
  }
}

function conn(depTs: number | null, arrTs: number | null, line: string | null): Connection {
  return {
    from: checkpoint(depTs, null),
    to: checkpoint(null, arrTs),
    duration: '00d01:00:00',
    transfers: 0,
    products: [],
    sections: [
      {
        journey: line
          ? {
              name: line,
              category: 'IC',
              categoryCode: null,
              number: '1',
              operator: 'SBB',
              to: 'B',
              passList: [],
            }
          : null,
        walk: line ? null : { duration: 300 },
        departure: checkpoint(depTs, null),
        arrival: checkpoint(null, arrTs),
      },
    ],
  }
}

describe('connectionKey', () => {
  it('builds a stable key from dep + arr + line', () => {
    expect(connectionKey(conn(1000, 2000, 'IC 1'))).toBe('1000|2000|IC 1')
  })

  it('gives two overlapping copies of the same connection an identical key (dedup)', () => {
    const a = conn(1000, 2000, 'IC 1')
    const b = conn(1000, 2000, 'IC 1')
    expect(connectionKey(a)).toBe(connectionKey(b))
  })

  it('distinguishes connections that differ in departure, arrival, or line', () => {
    const base = connectionKey(conn(1000, 2000, 'IC 1'))
    expect(connectionKey(conn(1500, 2000, 'IC 1'))).not.toBe(base)
    expect(connectionKey(conn(1000, 2500, 'IC 1'))).not.toBe(base)
    expect(connectionKey(conn(1000, 2000, 'IR 2'))).not.toBe(base)
  })

  it('falls back to section timestamps and the w sentinel when top-level fields are null', () => {
    const c = conn(null, null, null)
    // from/to top-level are null → falls through to section[0] dep (null → x) and walk line 'w'
    expect(connectionKey(c)).toBe('x|x|w')
  })
})
