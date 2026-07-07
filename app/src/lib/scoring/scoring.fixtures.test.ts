import { describe, expect, it } from 'vitest'
import type { Connection, Section } from '../../api/types.ts'
import { ConnectionsResponseSchema } from '../../api/types.ts'
import connectionsAllRail from '../../test/fixtures/connections-all-rail.json' with { type: 'json' }
import connectionsMixedMode from '../../test/fixtures/connections-mixed-mode.json' with { type: 'json' }
import connectionsGuardrail from '../../test/fixtures/connections-degenerate-guardrail.json' with { type: 'json' }
import { countDistinctTypes, classifySection } from './modes.ts'
import { rankConnections } from './rank.ts'

const MIN = 60
const T0 = 1_783_100_000

function checkpoint(name: string, depTs: number | null, arrTs: number | null) {
  return {
    station: { id: '1', name, coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp: depTs,
    arrivalTimestamp: arrTs,
    delay: null,
    platform: null,
  }
}

function seg(
  category: string,
  depTs: number,
  arrTs: number,
): Section {
  return {
    journey: {
      name: 'j',
      category,
      categoryCode: null,
      number: '1',
      operator: 'SBB',
      to: 'B',
      passList: [],
    },
    walk: null,
    departure: checkpoint('A', depTs, null),
    arrival: checkpoint('B', null, arrTs),
  }
}

function conn(sections: Section[], transfers = 0): Connection {
  return {
    from: checkpoint('A', sections[0]?.departure.departureTimestamp ?? null, null),
    to: checkpoint('B', null, sections[sections.length - 1]?.arrival.arrivalTimestamp ?? null),
    duration: '00d01:00:00',
    transfers,
    products: [],
    sections,
  }
}

const allRail = ConnectionsResponseSchema.parse(connectionsAllRail)
const mixedMode = ConnectionsResponseSchema.parse(connectionsMixedMode)
const guardrail = ConnectionsResponseSchema.parse(connectionsGuardrail)

describe('scoring engine end-to-end against captured fixtures', () => {
  it('fixtures all safeParse (including the new degenerate guardrail fixture)', () => {
    expect(ConnectionsResponseSchema.safeParse(connectionsGuardrail).success).toBe(true)
  })

  describe('SC1 — fewest-distinct-mode first, duration breaks ties', () => {
    it('ranks the all-rail fixture with all[] chronological and best = shortest single-mode trip', () => {
      const r = rankConnections(allRail.connections)
      // all[] is chronological by departure
      const deps = r.all.map((t) => t.departureTimestamp ?? Infinity)
      const sorted = [...deps].sort((a, b) => a - b)
      expect(deps).toEqual(sorted)
      // every all-rail trip is 1 distinct type, so best is the shortest-duration trip
      expect(r.best?.distinctTypes).toBe(1)
      const minDuration = Math.min(...r.all.map((t) => t.durationMinutes))
      expect(r.best?.durationMinutes).toBe(minDuration)
    })

    it('a simpler, slightly-slower trip still wins within the 10-min/type band (blend direction)', () => {
      const oneMode = conn([seg('IC', T0, T0 + 64 * MIN)]) // 1 mode, 64min → score 74
      const twoMode = conn([
        seg('IC', T0, T0 + 30 * MIN),
        seg('B', T0 + 32 * MIN, T0 + 57 * MIN),
      ]) // 2 modes, 57min → score 77
      const r = rankConnections([oneMode, twoMode])
      expect(r.best?.connection).toBe(oneMode)
      expect(r.best?.distinctTypes).toBe(1)
      expect(r.best?.durationMinutes).toBe(64)
    })
  })

  describe('SC2 — all-rail journey counts as 1 transport type', () => {
    it('every connection in the all-rail fixture has countDistinctTypes === 1', () => {
      for (const c of allRail.connections) {
        expect(countDistinctTypes(c)).toBe(1)
      }
    })
  })

  describe('SC3 — walk and empty sections excluded from the count', () => {
    it('the mixed-mode connection with a WALK leg counts 2 types (TRAIN + BUS)', () => {
      const withWalk = mixedMode.connections.find((c) =>
        c.sections.some((s) => classifySection(s) === 'WALK'),
      )
      expect(withWalk).toBeDefined()
      expect(countDistinctTypes(withWalk!)).toBe(2)
    })

    it('a connection with an empty sections array counts 0 types', () => {
      expect(countDistinctTypes(conn([]))).toBe(0)
    })
  })

  describe('SC4 — degenerate guardrail: slow 1-mode does not outrank fast 2-mode', () => {
    it('the 2-mode/70min trip is best over the 1-mode/5h trip', () => {
      const r = rankConnections(guardrail.connections)
      expect(r.best?.distinctTypes).toBe(2)
      expect(r.best?.durationMinutes).toBe(70)
      expect(r.best?.score).toBe(90)
      const slow = r.all.find((t) => t.distinctTypes === 1)
      expect(slow?.durationMinutes).toBe(300)
      expect(slow?.score).toBe(310)
    })
  })

  describe('unknown category folds to OTHER and counts as one type', () => {
    it('classifies an unknown category to OTHER', () => {
      const c = conn([seg('ZZZ', T0, T0 + 30 * MIN)])
      expect(classifySection(c.sections[0]!)).toBe('OTHER')
      expect(countDistinctTypes(c)).toBe(1)
    })
  })
})
