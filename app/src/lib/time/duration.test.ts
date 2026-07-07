import { describe, expect, it } from 'vitest'
import {
  DURATION_UNAVAILABLE,
  computeDurationMinutes,
  formatDuration,
  parseApiDateTime,
  parseDurationString,
} from './duration.ts'

describe('computeDurationMinutes', () => {
  it('computes whole minutes from epoch-second timestamps', () => {
    // 08:00 -> 08:58 = 58 min
    const dep = Date.UTC(2026, 6, 7, 6, 0, 0) / 1000
    const arr = Date.UTC(2026, 6, 7, 6, 58, 0) / 1000
    expect(computeDurationMinutes(dep, arr)).toBe(58)
  })

  it('handles an overnight trip with a correct positive value', () => {
    const dep = Date.UTC(2026, 6, 7, 21, 30, 0) / 1000
    const arr = Date.UTC(2026, 6, 8, 5, 15, 0) / 1000
    expect(computeDurationMinutes(dep, arr)).toBe(7 * 60 + 45)
  })

  it('computes correct elapsed minutes across the Europe/Zurich DST spring-forward boundary', () => {
    // 2026-03-29 02:00 CET -> 03:00 CEST (clocks skip an hour).
    // Real elapsed wall-window 01:30 CET .. 03:30 CEST is 60 real minutes.
    const dep = parseApiDateTime('2026-03-29T01:30:00+0100').getTime() / 1000
    const arr = parseApiDateTime('2026-03-29T03:30:00+0200').getTime() / 1000
    expect(computeDurationMinutes(dep, arr)).toBe(60)
  })

  it('returns the NaN sentinel (never throws) when a timestamp is null', () => {
    expect(computeDurationMinutes(null, 123)).toBe(DURATION_UNAVAILABLE)
    expect(computeDurationMinutes(123, null)).toBe(DURATION_UNAVAILABLE)
    expect(Number.isNaN(DURATION_UNAVAILABLE)).toBe(true)
  })

  it('never yields NaN for a valid trip', () => {
    const dep = 1_780_000_000
    const arr = 1_780_003_480
    expect(Number.isNaN(computeDurationMinutes(dep, arr))).toBe(false)
  })
})

describe('parseApiDateTime', () => {
  it('parses a colon-less offset (+0200) to the correct instant', () => {
    const d = parseApiDateTime('2026-07-07T15:33:00+0200')
    // 15:33 +02:00 == 13:33 UTC
    expect(d.toISOString()).toBe('2026-07-07T13:33:00.000Z')
  })

  it('parses a negative colon-less offset', () => {
    const d = parseApiDateTime('2026-07-07T15:33:00-0500')
    expect(d.toISOString()).toBe('2026-07-07T20:33:00.000Z')
  })
})

describe('formatDuration', () => {
  it('renders hours and minutes', () => {
    expect(formatDuration(115)).toBe('1h 55min')
  })

  it('renders minutes only when under an hour', () => {
    expect(formatDuration(45)).toBe('45min')
  })

  it('renders a placeholder for the NaN sentinel', () => {
    expect(formatDuration(DURATION_UNAVAILABLE)).toBe('—')
  })
})

describe('parseDurationString (display fallback only)', () => {
  it('parses the API "00d01:55:00" format to minutes', () => {
    expect(parseDurationString('00d01:55:00')).toBe(115)
  })

  it('handles a multi-day duration', () => {
    expect(parseDurationString('01d02:30:00')).toBe(24 * 60 + 150)
  })

  it('returns the NaN sentinel for a malformed string', () => {
    expect(parseDurationString('nonsense')).toBe(DURATION_UNAVAILABLE)
  })
})
