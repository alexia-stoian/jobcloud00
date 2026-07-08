import { describe, expect, it } from 'vitest'
import { occupancyLook } from './occupancyLook.ts'

describe('occupancyLook', () => {
  it('maps capacity levels 1, 2, and 3', () => {
    expect(occupancyLook(1)).toEqual({ level: 'low', label: 'Low occupancy', icon: '▁' })
    expect(occupancyLook(2)).toEqual({ level: 'medium', label: 'Medium occupancy', icon: '▁▅' })
    expect(occupancyLook(3)).toEqual({ level: 'high', label: 'High occupancy', icon: '▁▅█' })
  })

  it('returns null when capacity is absent or invalid', () => {
    expect(occupancyLook(null)).toBeNull()
    expect(occupancyLook(undefined)).toBeNull()
    expect(occupancyLook(0)).toBeNull()
    expect(occupancyLook(4)).toBeNull()
  })
})
