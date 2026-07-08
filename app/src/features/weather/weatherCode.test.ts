import { describe, expect, it } from 'vitest'
import { weatherLook } from './weatherCode.ts'

describe('weatherLook', () => {
  it('maps clear sky', () => {
    expect(weatherLook(0)).toEqual({ label: 'Clear sky', emoji: '☀️' })
  })

  it('maps rain and snow ranges', () => {
    expect(weatherLook(63).label).toBe('Rain')
    expect(weatherLook(73).label).toBe('Snow')
    expect(weatherLook(95).label).toBe('Thunderstorm')
  })

  it('falls back to Unknown for unmapped codes', () => {
    expect(weatherLook(999)).toEqual({ label: 'Unknown', emoji: '❓' })
  })

  it('falls back to Unknown for null/undefined', () => {
    expect(weatherLook(null).label).toBe('Unknown')
    expect(weatherLook(undefined).label).toBe('Unknown')
  })
})
