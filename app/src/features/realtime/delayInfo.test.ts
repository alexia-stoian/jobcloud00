/**
 * Phase 8 Trip Realtime tests live beside the deletable realtime feature files.
 */
import { describe, expect, it } from 'vitest'
import { formatDelay } from './delayInfo.ts'

describe('formatDelay', () => {
  it('formats a positive delay with a prime suffix', () => {
    expect(formatDelay(3)).toBe('+3′')
  })

  it('returns null for zero delay', () => {
    expect(formatDelay(0)).toBeNull()
  })

  it('returns null for null and undefined delay', () => {
    expect(formatDelay(null)).toBeNull()
    expect(formatDelay(undefined)).toBeNull()
  })

  it('formats a large delay', () => {
    expect(formatDelay(125)).toBe('+125′')
  })
})