import { describe, expect, it } from 'vitest'
import type { Connection, Section } from '../../api/types.ts'
import {
  buildBreakdown,
  computeConnectionDuration,
  rankConnections,
  scoreConnection,
} from './rank.ts'

const MIN = 60 // one minute in epoch SECONDS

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

/** Vehicle section from `fromName`@depTs to `toName`@arrTs. */
function seg(
  category: string,
  fromName: string,
  depTs: number,
  toName: string,
  arrTs: number,
): Section {
  return {
    journey: {
      name: 'j',
      category,
      categoryCode: null,
      number: '1',
      operator: 'SBB',
      to: toName,
      passList: [],
    },
    walk: null,
    departure: checkpoint(fromName, depTs, null),
    arrival: checkpoint(toName, null, arrTs),
  }
}

function walkSeg(fromName: string, depTs: number, toName: string, arrTs: number): Section {
  return {
    journey: null,
    walk: { duration: (arrTs - depTs) },
    departure: checkpoint(fromName, depTs, null),
    arrival: checkpoint(toName, null, arrTs),
  }
}

function conn(sections: Section[], transfers = 0, duration = '00d01:00:00'): Connection {
  return {
    from: checkpoint('A', sections[0]?.departure.departureTimestamp ?? null, null),
    to: checkpoint(
      'B',
      null,
      sections[sections.length - 1]?.arrival.arrivalTimestamp ?? null,
    ),
    duration,
    transfers,
    products: [],
    sections,
  }
}

const T0 = 1_783_000_000 // arbitrary epoch-second base

describe('computeConnectionDuration (Task 1)', () => {
  it('derives whole-journey span from first dep → last arr timestamps', () => {
    const c = conn([
      seg('IC', 'A', T0, 'Mid', T0 + 30 * MIN),
      seg('RE', 'Mid', T0 + 32 * MIN, 'B', T0 + 56 * MIN),
    ])
    expect(computeConnectionDuration(c)).toBe(56)
  })

  it('falls back to the duration string when the last arrival timestamp is null', () => {
    const s = seg('IC', 'A', T0, 'B', T0 + 30 * MIN)
    s.arrival.arrivalTimestamp = null
    const c = conn([s], 0, '00d01:15:00')
    expect(computeConnectionDuration(c)).toBe(75)
  })
})

describe('scoreConnection (Task 1)', () => {
  it('scores an all-rail IC-only ~56min trip as 10*1 + 56 = 66', () => {
    const c = conn([seg('IC', 'A', T0, 'B', T0 + 56 * MIN)])
    expect(scoreConnection(c)).toBe(66)
  })

  it('scores a train+walk+bus ~121min trip as 10*2 + 121 = 141', () => {
    const c = conn([
      seg('IC', 'A', T0, 'Mid', T0 + 60 * MIN),
      walkSeg('Mid', T0 + 60 * MIN, 'Stop', T0 + 63 * MIN),
      seg('B', 'Stop', T0 + 65 * MIN, 'B', T0 + 121 * MIN),
    ])
    expect(scoreConnection(c)).toBe(141)
  })

  it('GUARDRAIL: 1-mode/300min (310) loses to 2-mode/70min (90)', () => {
    const slow1 = conn([seg('IC', 'A', T0, 'B', T0 + 300 * MIN)])
    const fast2 = conn([
      seg('IC', 'A', T0, 'Mid', T0 + 40 * MIN),
      seg('B', 'Mid', T0 + 42 * MIN, 'B', T0 + 70 * MIN),
    ])
    expect(scoreConnection(slow1)).toBe(310)
    expect(scoreConnection(fast2)).toBe(90)
    expect(scoreConnection(fast2)).toBeLessThan(scoreConnection(slow1))
  })

  it('sorts an un-timable trip last without NaN', () => {
    const s = seg('IC', 'A', T0, 'B', T0 + 30 * MIN)
    s.arrival.arrivalTimestamp = null
    const untimable = conn([s], 0, 'not-a-duration')
    expect(Number.isNaN(scoreConnection(untimable))).toBe(false)
    expect(scoreConnection(untimable)).toBeGreaterThan(10_000)
  })
})

describe('buildBreakdown (Task 1)', () => {
  it('preserves section order and tags walk vs rail with real durations', () => {
    const c = conn([
      seg('IC', 'A', T0, 'Mid', T0 + 30 * MIN),
      walkSeg('Mid', T0 + 30 * MIN, 'Stop', T0 + 35 * MIN),
    ])
    const bd = buildBreakdown(c)
    expect(bd).toHaveLength(2)
    expect(bd[0]?.tag).toBe('TRAIN')
    expect(bd[0]?.category).toBe('IC')
    expect(bd[0]?.durationMinutes).toBe(30)
    expect(bd[1]?.tag).toBe('WALK')
    expect(bd[1]?.durationMinutes).toBe(5)
    expect(bd[1]?.fromName).toBe('Mid')
    expect(bd[1]?.toName).toBe('Stop')
  })

  it('surfaces departurePlatform/arrivalPlatform from the section checkpoints', () => {
    const s = seg('IC', 'A', T0, 'B', T0 + 30 * MIN)
    s.departure.platform = '7'
    s.arrival.platform = '3'
    const bd = buildBreakdown(conn([s]))
    expect(bd[0]?.departurePlatform).toBe('7')
    expect(bd[0]?.arrivalPlatform).toBe('3')
  })

  it('coerces a null platform to null (?? null)', () => {
    const s = seg('IC', 'A', T0, 'B', T0 + 30 * MIN)
    s.departure.platform = null
    s.arrival.platform = null
    const bd = buildBreakdown(conn([s]))
    expect(bd[0]?.departurePlatform).toBeNull()
    expect(bd[0]?.arrivalPlatform).toBeNull()
  })
})

describe('rankConnections (Task 2)', () => {
  it('returns { best: null, all: [] } for empty input', () => {
    expect(rankConnections([])).toEqual({ best: null, all: [] })
  })

  it('single connection → best === all[0], isBest true', () => {
    const c = conn([seg('IC', 'A', T0, 'B', T0 + 56 * MIN)])
    const r = rankConnections([c])
    expect(r.all).toHaveLength(1)
    expect(r.best).toBe(r.all[0])
    expect(r.best?.isBest).toBe(true)
  })

  it('best is the fewest-distinct-mode trip within the blend band (SC1)', () => {
    const rail = conn([seg('IC', 'A', T0 + 10 * MIN, 'B', T0 + 75 * MIN)]) // 1 mode, 65min → 75
    const mixed = conn([
      seg('IC', 'A', T0, 'Mid', T0 + 30 * MIN),
      seg('B', 'Mid', T0 + 32 * MIN, 'B', T0 + 60 * MIN),
    ]) // 2 modes, 60min → 80
    const r = rankConnections([rail, mixed])
    expect(r.best?.connection).toBe(rail)
    expect(r.best?.distinctTypes).toBe(1)
  })

  it('orders all[] chronologically by departure regardless of best', () => {
    const later = conn([seg('IC', 'A', T0 + 100 * MIN, 'B', T0 + 130 * MIN)])
    const earlier = conn([
      seg('IC', 'A', T0, 'Mid', T0 + 20 * MIN),
      seg('B', 'Mid', T0 + 22 * MIN, 'B', T0 + 40 * MIN),
    ])
    const r = rankConnections([later, earlier])
    expect(r.all[0]?.departureTimestamp).toBe(T0)
    expect(r.all[1]?.departureTimestamp).toBe(T0 + 100 * MIN)
    // exactly one isBest, and it is the same object as best
    const flagged = r.all.filter((t) => t.isBest)
    expect(flagged).toHaveLength(1)
    expect(flagged[0]).toBe(r.best)
  })

  it('tiebreak: equal score → fewer transfers → earlier arrival (D-03)', () => {
    // both 1-mode, 60min → score 70; A has 2 transfers, B has 0 transfers
    const a = conn([seg('IC', 'A', T0, 'B', T0 + 60 * MIN)], 2)
    const b = conn([seg('IC', 'A', T0 + 5 * MIN, 'B', T0 + 65 * MIN)], 0)
    const r = rankConnections([a, b])
    expect(r.best?.transfers).toBe(0)

    // equal score AND equal transfers → earlier arrival wins
    const c1 = conn([seg('IC', 'A', T0, 'B', T0 + 60 * MIN)], 0) // arr T0+60
    const c2 = conn([seg('IC', 'A', T0 + 10 * MIN, 'B', T0 + 70 * MIN)], 0) // arr T0+70
    const r2 = rankConnections([c2, c1])
    expect(r2.best?.arrivalTimestamp).toBe(T0 + 60 * MIN)
  })

  it('guardrail set → 2-mode/70min is best over 1-mode/5h (SC4)', () => {
    const slow1 = conn([seg('IC', 'A', T0, 'B', T0 + 300 * MIN)])
    const fast2 = conn([
      seg('IC', 'A', T0 + 10 * MIN, 'Mid', T0 + 40 * MIN),
      seg('B', 'Mid', T0 + 42 * MIN, 'B', T0 + 80 * MIN),
    ])
    const r = rankConnections([slow1, fast2])
    expect(r.best?.distinctTypes).toBe(2)
    expect(r.best?.durationMinutes).toBe(70)
  })

  it('does not mutate the caller array', () => {
    const c1 = conn([seg('IC', 'A', T0 + 100 * MIN, 'B', T0 + 160 * MIN)])
    const c2 = conn([seg('IC', 'A', T0, 'B', T0 + 60 * MIN)])
    const input = [c1, c2]
    rankConnections(input)
    expect(input[0]).toBe(c1)
    expect(input[1]).toBe(c2)
  })
})
