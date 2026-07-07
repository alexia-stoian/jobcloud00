import { describe, expect, it } from 'vitest'
import { nowDatetimeLocal } from './datetime.ts'

describe('nowDatetimeLocal', () => {
  it('formats a Date as local YYYY-MM-DDTHH:mm, dropping seconds', () => {
    // Month is 0-indexed: 6 = July
    expect(nowDatetimeLocal(new Date(2026, 6, 7, 16, 5, 42, 999))).toBe(
      '2026-07-07T16:05',
    )
  })

  it('zero-pads single-digit month, day, hour and minute', () => {
    expect(nowDatetimeLocal(new Date(2026, 0, 3, 9, 7))).toBe('2026-01-03T09:07')
  })

  it('handles midnight correctly', () => {
    expect(nowDatetimeLocal(new Date(2026, 11, 31, 0, 0))).toBe(
      '2026-12-31T00:00',
    )
  })
})
