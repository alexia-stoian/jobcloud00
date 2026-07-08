import { describe, expect, it } from 'vitest'
import { ConnectionSchema } from './types.ts'

const station = {
  id: '8507000',
  name: 'Bern',
  coordinate: { type: 'WGS84', x: 46.948, y: 7.439 },
}

const checkpoint = {
  station,
  departure: '2026-07-07T08:00:00+0200',
  arrival: null,
  departureTimestamp: 1_780_000_000,
  arrivalTimestamp: null,
  delay: null,
  platform: '3',
}

const connection = {
  from: checkpoint,
  to: checkpoint,
  duration: '00d00:58:00',
  transfers: 0,
  products: ['IC'],
  sections: [],
}

describe('ConnectionSchema occupancy capacities', () => {
  it('parses second-class capacity numbers', () => {
    expect(ConnectionSchema.parse({ ...connection, capacity2nd: 2 }).capacity2nd).toBe(2)
  })

  it('coerces empty second-class capacity to null', () => {
    expect(ConnectionSchema.parse({ ...connection, capacity2nd: '' }).capacity2nd).toBeNull()
  })

  it('does not throw when second-class capacity is absent', () => {
    expect(() => ConnectionSchema.parse(connection)).not.toThrow()
  })
})
