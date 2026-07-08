import { describe, expect, it } from 'vitest'
import type { Checkpoint, Connection, Section } from '../../api/types.ts'
import { tripPolyline } from './tripGeometry.ts'

function checkpoint(lat: number | null, lng: number | null): Checkpoint {
  return {
    station: {
      id: '1',
      name: 'S',
      coordinate: lat === null && lng === null ? null : { type: 'WGS84', x: lat, y: lng },
      icon: null,
    },
    departure: null,
    arrival: null,
    departureTimestamp: null,
    arrivalTimestamp: null,
    delay: null,
    platform: null,
  }
}

function section(
  dep: Checkpoint,
  arr: Checkpoint,
  opts: { walk?: boolean; passList?: Checkpoint[] } = {},
): Section {
  return {
    journey: opts.walk
      ? null
      : {
          name: 'IC1',
          category: 'IC',
          categoryCode: null,
          number: '1',
          operator: 'SBB',
          to: 'B',
          passList: opts.passList ?? [],
        },
    walk: opts.walk ? { duration: 120 } : null,
    departure: dep,
    arrival: arr,
  }
}

function connection(sections: Section[], from: Checkpoint, to: Checkpoint): Connection {
  return {
    from,
    to,
    duration: '00d00:30:00',
    transfers: Math.max(0, sections.length - 1),
    products: [],
    sections,
  }
}

describe('tripPolyline', () => {
  it('traces from → section endpoints → to in order', () => {
    const a = checkpoint(47.0, 8.0)
    const b = checkpoint(47.5, 8.5)
    const conn = connection([section(a, b)], a, b)
    expect(tripPolyline(conn)).toEqual([
      [47.0, 8.0],
      [47.5, 8.5],
    ])
  })

  it('includes intermediate passList stops for a transit section', () => {
    const a = checkpoint(47.0, 8.0)
    const mid = checkpoint(47.2, 8.2)
    const b = checkpoint(47.5, 8.5)
    const conn = connection([section(a, b, { passList: [a, mid, b] })], a, b)
    expect(tripPolyline(conn)).toEqual([
      [47.0, 8.0],
      [47.2, 8.2],
      [47.5, 8.5],
    ])
  })

  it('collapses consecutive duplicate points across section joins', () => {
    const a = checkpoint(47.0, 8.0)
    const b = checkpoint(47.5, 8.5)
    const c = checkpoint(48.0, 9.0)
    const conn = connection([section(a, b), section(b, c)], a, c)
    expect(tripPolyline(conn)).toEqual([
      [47.0, 8.0],
      [47.5, 8.5],
      [48.0, 9.0],
    ])
  })

  it('skips checkpoints without valid coordinates', () => {
    const a = checkpoint(47.0, 8.0)
    const bad = checkpoint(null, null)
    const c = checkpoint(48.0, 9.0)
    const conn = connection([section(a, c, { passList: [a, bad, c] })], a, c)
    expect(tripPolyline(conn)).toEqual([
      [47.0, 8.0],
      [48.0, 9.0],
    ])
  })

  it('drops out-of-range and (0,0) coordinates', () => {
    const zero = checkpoint(0, 0)
    const oob = checkpoint(200, 8)
    const good = checkpoint(47.0, 8.0)
    const conn = connection([section(zero, good, { passList: [zero, oob, good] })], zero, good)
    expect(tripPolyline(conn)).toEqual([[47.0, 8.0]])
  })

  it('returns [] when no coordinates are available', () => {
    const bad = checkpoint(null, null)
    const conn = connection([section(bad, bad)], bad, bad)
    expect(tripPolyline(conn)).toEqual([])
  })

  it('uses walk section endpoints too', () => {
    const a = checkpoint(47.0, 8.0)
    const b = checkpoint(47.01, 8.01)
    const conn = connection([section(a, b, { walk: true })], a, b)
    expect(tripPolyline(conn)).toEqual([
      [47.0, 8.0],
      [47.01, 8.01],
    ])
  })
})
