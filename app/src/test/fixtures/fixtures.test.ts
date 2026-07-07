import { describe, expect, it } from 'vitest'
import {
  ConnectionsResponseSchema,
  LocationsResponseSchema,
} from '../../api/types.ts'
import locationsZuer from './locations-zuer.json' with { type: 'json' }
import connectionsAllRail from './connections-all-rail.json' with { type: 'json' }
import connectionsMixedMode from './connections-mixed-mode.json' with { type: 'json' }

describe('captured API fixtures validate against the 01-02 Zod schemas', () => {
  it('locations-zuer.json safeParses against LocationsResponseSchema', () => {
    const result = LocationsResponseSchema.safeParse(locationsZuer)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.stations.length).toBeGreaterThan(0)
    }
  })

  it('connections-all-rail.json safeParses and carries numeric timestamps + rail categories', () => {
    const result = ConnectionsResponseSchema.safeParse(connectionsAllRail)
    expect(result.success).toBe(true)
    if (result.success) {
      const first = result.data.connections[0]
      expect(first).toBeDefined()
      const dep = first?.sections[0]?.departure.departureTimestamp
      expect(typeof dep).toBe('number')
      const cats = result.data.connections
        .flatMap((c) => c.sections)
        .map((s) => s.journey?.category)
        .filter((c): c is string => Boolean(c))
      expect(cats.some((c) => ['IC', 'IR', 'S', 'R', 'RE', 'EC'].includes(c))).toBe(true)
    }
  })

  it('connections-mixed-mode.json safeParses and includes a bus leg', () => {
    const result = ConnectionsResponseSchema.safeParse(connectionsMixedMode)
    expect(result.success).toBe(true)
    if (result.success) {
      const cats = result.data.connections
        .flatMap((c) => c.sections)
        .map((s) => s.journey?.category)
        .filter((c): c is string => Boolean(c))
      expect(cats).toContain('B')
      expect(cats.some((c) => ['IC', 'IR', 'S', 'R', 'RE', 'EC'].includes(c))).toBe(true)
    }
  })
})
