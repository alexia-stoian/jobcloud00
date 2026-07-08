import { describe, expect, it } from 'vitest'
import type { Connection, Section } from '../../api/types.ts'
import {
  CATEGORY_MODE_MAP,
  classifySection,
  countDistinctTypes,
  extractModes,
  type ModeClass,
} from './modes.ts'

/** Minimal synthetic Section for a vehicle leg with the given category. */
function vehicleSection(category: string | null): Section {
  return {
    journey: {
      name: 't',
      category,
      categoryCode: null,
      number: '1',
      operator: 'SBB',
      to: 'X',
      passList: [],
    },
    walk: null,
    departure: makeCheckpoint(1000),
    arrival: makeCheckpoint(2000),
  }
}

/** Minimal synthetic WALK Section. */
function walkSection(): Section {
  return {
    journey: null,
    walk: { duration: 180 },
    departure: makeCheckpoint(2000),
    arrival: makeCheckpoint(2100),
  }
}

/** A walk-shaped section where journey is null but walk is also null (edge case). */
function nullJourneySection(): Section {
  return {
    journey: null,
    walk: null,
    departure: makeCheckpoint(2000),
    arrival: makeCheckpoint(2100),
  }
}

function makeCheckpoint(ts: number) {
  return {
    station: { id: '1', name: 'S', coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp: ts,
    arrivalTimestamp: ts,
    delay: null,
    platform: null,
  }
}

function connection(sections: Section[]): Connection {
  return {
    from: makeCheckpoint(1000),
    to: makeCheckpoint(2000),
    duration: '00d01:00:00',
    transfers: 0,
    products: [],
    sections,
  }
}

describe('CATEGORY_MODE_MAP (Task 1)', () => {
  it('folds every rail subtype to TRAIN', () => {
    expect(CATEGORY_MODE_MAP['IC']).toBe('TRAIN')
    expect(CATEGORY_MODE_MAP['IR']).toBe('TRAIN')
    expect(CATEGORY_MODE_MAP['RE']).toBe('TRAIN')
    expect(CATEGORY_MODE_MAP['ICE']).toBe('TRAIN')
    expect(CATEGORY_MODE_MAP['S']).toBe('TRAIN')
    expect(CATEGORY_MODE_MAP['R']).toBe('TRAIN')
    expect(CATEGORY_MODE_MAP['EC']).toBe('TRAIN')
  })

  it('maps bus/tram/boat/cable codes', () => {
    expect(CATEGORY_MODE_MAP['B']).toBe('BUS')
    expect(CATEGORY_MODE_MAP['T']).toBe('TRAM')
    expect(CATEGORY_MODE_MAP['BAT']).toBe('BOAT')
    expect(CATEGORY_MODE_MAP['GB']).toBe('CABLE')
    expect(CATEGORY_MODE_MAP['FUN']).toBe('CABLE')
    expect(CATEGORY_MODE_MAP['PB']).toBe('CABLE')
  })

  it('does not contain unknown codes (classifier handles OTHER fallback)', () => {
    expect(CATEGORY_MODE_MAP['ZZ']).toBeUndefined()
    expect(CATEGORY_MODE_MAP['QQ']).toBeUndefined()
  })

  it('maps metro codes (M/METRO/U) to METRO', () => {
    expect(CATEGORY_MODE_MAP['M']).toBe('METRO')
    expect(CATEGORY_MODE_MAP['METRO']).toBe('METRO')
    expect(CATEGORY_MODE_MAP['U']).toBe('METRO')
  })

  it('only maps to known counted classes', () => {
    const classes = new Set<ModeClass>(Object.values(CATEGORY_MODE_MAP))
    for (const c of classes) {
      expect(['TRAIN', 'BUS', 'TRAM', 'METRO', 'BOAT', 'CABLE', 'OTHER']).toContain(c)
    }
  })
})

describe('classifySection (Task 2)', () => {
  it('tags a walk section WALK even if a journey is somehow present', () => {
    const s = vehicleSection('IC')
    s.walk = { duration: 120 }
    expect(classifySection(s)).toBe('WALK')
  })

  it('tags a null-journey section WALK', () => {
    expect(classifySection(nullJourneySection())).toBe('WALK')
    expect(classifySection(walkSection())).toBe('WALK')
  })

  it('classifies rail to TRAIN and bus to BUS', () => {
    expect(classifySection(vehicleSection('IC'))).toBe('TRAIN')
    expect(classifySection(vehicleSection('B'))).toBe('BUS')
  })

  it('folds unknown or blank categories to OTHER', () => {
    expect(classifySection(vehicleSection('ZZZ'))).toBe('OTHER')
    expect(classifySection(vehicleSection(''))).toBe('OTHER')
    expect(classifySection(vehicleSection(null))).toBe('OTHER')
  })

  it('is case-insensitive on the category code', () => {
    expect(classifySection(vehicleSection('ic'))).toBe('TRAIN')
  })
})

describe('countDistinctTypes + extractModes (Task 2)', () => {
  it('counts an all-rail multi-leg journey as 1 type', () => {
    const c = connection([vehicleSection('IC'), vehicleSection('RE'), vehicleSection('ICE')])
    expect(countDistinctTypes(c)).toBe(1)
    expect(extractModes(c)).toEqual(['TRAIN'])
  })

  it('excludes WALK from the count for train+walk+bus', () => {
    const c = connection([vehicleSection('IC'), walkSection(), vehicleSection('B')])
    expect(countDistinctTypes(c)).toBe(2)
    expect(extractModes(c)).toEqual(['TRAIN', 'BUS'])
  })

  it('counts a walk-only connection as 0', () => {
    expect(countDistinctTypes(connection([walkSection()]))).toBe(0)
    expect(extractModes(connection([walkSection()]))).toEqual([])
  })

  it('counts an empty sections array as 0', () => {
    expect(countDistinctTypes(connection([]))).toBe(0)
    expect(extractModes(connection([]))).toEqual([])
  })

  it('folds an unknown category into a single OTHER type', () => {
    const c = connection([vehicleSection('ZZZ'), vehicleSection('WWW')])
    expect(countDistinctTypes(c)).toBe(1)
    expect(extractModes(c)).toEqual(['OTHER'])
  })
})
