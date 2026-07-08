import { describe, expect, it } from 'vitest'
import type { Connection, Section } from '../../api/types.ts'
import type { RankedTrip, SectionBreakdown } from '../../lib/scoring/rank.ts'
import { buildTripIcs, icsDateUTC } from './buildTripIcs.ts'

const DEP = Date.UTC(2026, 6, 7, 6, 0, 5) / 1000
const ARR = Date.UTC(2026, 6, 7, 6, 56, 5) / 1000

function checkpoint(name: string, departureTimestamp: number | null, arrivalTimestamp: number | null) {
  return {
    station: { id: name, name, coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp,
    arrivalTimestamp,
    delay: null,
    platform: null,
  }
}

function section(from: string, to: string): Section {
  return {
    journey: {
      name: 'IC 8',
      category: 'IC',
      categoryCode: null,
      number: '8',
      operator: 'SBB',
      to,
      passList: [],
    },
    walk: null,
    departure: checkpoint(from, DEP, null),
    arrival: checkpoint(to, null, ARR),
  }
}

const breakdown: SectionBreakdown[] = [
  {
    tag: 'TRAIN',
    category: 'IC 8',
    fromName: 'Zürich HB, Main',
    toName: 'Bern; Bahnhof',
    departureTimestamp: DEP,
    arrivalTimestamp: ARR,
    departurePlatform: '7',
    arrivalPlatform: '3',
    durationMinutes: 56,
  },
  {
    tag: 'WALK',
    category: null,
    fromName: 'Bern; Bahnhof',
    toName: 'Exit \\ West',
    departureTimestamp: ARR,
    arrivalTimestamp: ARR + 120,
    departurePlatform: null,
    arrivalPlatform: null,
    durationMinutes: 2,
  },
]

function connection(): Connection {
  return {
    from: checkpoint('Zürich HB', DEP, null),
    to: checkpoint('Bern', null, ARR),
    duration: '00d00:56:00',
    transfers: 0,
    products: ['IC'],
    sections: [section('Zürich HB', 'Bern')],
  }
}

function trip(overrides: Partial<RankedTrip> = {}): RankedTrip {
  return {
    connection: connection(),
    distinctTypes: 1,
    durationMinutes: 56,
    score: 66,
    transfers: 0,
    arrivalTimestamp: ARR,
    departureTimestamp: DEP,
    isBest: true,
    breakdown,
    ...overrides,
  }
}

describe('buildTripIcs', () => {
  it('formats epoch seconds as UTC basic iCalendar dates', () => {
    expect(icsDateUTC(DEP)).toBe('20260707T060005Z')
  })

  it('builds a valid calendar event with the expected start, summary, and CRLF endings', () => {
    const ics = buildTripIcs(trip())

    expect(ics).toContain('BEGIN:VCALENDAR\r\n')
    expect(ics).toContain('VERSION:2.0\r\n')
    expect(ics).toContain('BEGIN:VEVENT\r\n')
    expect(ics).toContain('DTSTART:20260707T060005Z\r\n')
    expect(ics).toContain('DTEND:20260707T065605Z\r\n')
    expect(ics).toContain('SUMMARY:Zürich HB → Bern\r\n')
    expect(ics).toContain('END:VEVENT\r\nEND:VCALENDAR\r\n')
    expect(ics.replaceAll('\r\n', '')).not.toContain('\n')
  })

  it('escapes DESCRIPTION text and excludes walk legs', () => {
    const ics = buildTripIcs(trip())

    expect(ics).toContain('DESCRIPTION:IC 8: Zürich HB\\, Main → Bern\\; Bahnhof\r\n')
    expect(ics).not.toContain('Exit \\\\ West')
  })

  it('omits DTEND but keeps DTSTART when arrival timestamp is missing', () => {
    const ics = buildTripIcs(trip({ arrivalTimestamp: null }))

    expect(ics).toContain('DTSTART:20260707T060005Z\r\n')
    expect(ics).not.toContain('DTEND:')
  })
})
