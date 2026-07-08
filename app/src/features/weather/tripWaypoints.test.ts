import { describe, expect, it } from 'vitest'
import type { Checkpoint, Connection, Section } from '../../api/types.ts'
import { tripWeatherWaypoints } from './tripWaypoints.ts'

function checkpoint(
  name: string,
  lat: number | null,
  lng: number | null,
  ts: number | null = null,
): Checkpoint {
  return {
    station: {
      id: '1',
      name,
      coordinate: lat === null && lng === null ? null : { type: 'WGS84', x: lat, y: lng },
      icon: null,
    },
    departure: null,
    arrival: null,
    departureTimestamp: ts,
    arrivalTimestamp: ts,
    delay: null,
    platform: null,
  }
}

function section(dep: Checkpoint, arr: Checkpoint, walk = false): Section {
  return {
    journey: walk
      ? null
      : {
          name: 'IC1',
          category: 'IC',
          categoryCode: null,
          number: '1',
          operator: 'SBB',
          to: 'B',
          passList: [],
        },
    walk: walk ? { duration: 120 } : null,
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

describe('tripWeatherWaypoints', () => {
  it('returns the departure of each transit section plus the destination', () => {
    const bern = checkpoint('Bern', 46.95, 7.44)
    const olten = checkpoint('Olten', 47.35, 7.9)
    const zurich = checkpoint('Zürich HB', 47.38, 8.54)
    // Bern → Olten (IC), Olten → Zürich (IC)
    const conn = connection(
      [section(bern, olten), section(olten, zurich)],
      bern,
      zurich,
    )
    expect(tripWeatherWaypoints(conn)).toEqual([
      { name: 'Bern', latitude: 46.95, longitude: 7.44, timestamp: null },
      { name: 'Olten', latitude: 47.35, longitude: 7.9, timestamp: null },
      { name: 'Zürich HB', latitude: 47.38, longitude: 8.54, timestamp: null },
    ])
  })

  it('captures the boarding time of each mode and the arrival time at the destination', () => {
    const bern = checkpoint('Bern', 46.95, 7.44, 1000)
    const olten = checkpoint('Olten', 47.35, 7.9, 2000)
    const zurich = checkpoint('Zürich HB', 47.38, 8.54, 3000)
    const conn = connection(
      [section(bern, olten), section(olten, zurich)],
      bern,
      zurich,
    )
    // Boarding stations use their departure time; destination uses connection.to arrival time.
    expect(tripWeatherWaypoints(conn)).toEqual([
      { name: 'Bern', latitude: 46.95, longitude: 7.44, timestamp: 1000 },
      { name: 'Olten', latitude: 47.35, longitude: 7.9, timestamp: 2000 },
      { name: 'Zürich HB', latitude: 47.38, longitude: 8.54, timestamp: 3000 },
    ])
  })

  it('skips walk sections (they are not a boarded mode)', () => {
    const a = checkpoint('A', 46.0, 7.0)
    const b = checkpoint('B', 46.1, 7.1)
    const c = checkpoint('C', 46.2, 7.2)
    // walk A→B, then train B→C
    const conn = connection([section(a, b, true), section(b, c)], a, c)
    expect(tripWeatherWaypoints(conn)).toEqual([
      { name: 'B', latitude: 46.1, longitude: 7.1, timestamp: null },
      { name: 'C', latitude: 46.2, longitude: 7.2, timestamp: null },
    ])
  })

  it('de-duplicates waypoints at the same place', () => {
    const a = checkpoint('A', 46.0, 7.0)
    const b = checkpoint('B', 46.5, 7.5)
    // A→B then B→B (destination equals last boarding point)
    const conn = connection([section(a, b), section(b, b)], a, b)
    expect(tripWeatherWaypoints(conn)).toEqual([
      { name: 'A', latitude: 46.0, longitude: 7.0, timestamp: null },
      { name: 'B', latitude: 46.5, longitude: 7.5, timestamp: null },
    ])
  })

  it('skips waypoints without valid coordinates', () => {
    const a = checkpoint('A', 46.0, 7.0)
    const bad = checkpoint('Bad', null, null)
    const c = checkpoint('C', 46.2, 7.2)
    const conn = connection([section(a, bad), section(bad, c)], a, c)
    expect(tripWeatherWaypoints(conn)).toEqual([
      { name: 'A', latitude: 46.0, longitude: 7.0, timestamp: null },
      { name: 'C', latitude: 46.2, longitude: 7.2, timestamp: null },
    ])
  })

  it('returns [] when nothing has coordinates', () => {
    const bad = checkpoint('Bad', null, null)
    const conn = connection([section(bad, bad)], bad, bad)
    expect(tripWeatherWaypoints(conn)).toEqual([])
  })
})
