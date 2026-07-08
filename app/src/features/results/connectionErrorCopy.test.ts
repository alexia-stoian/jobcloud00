import { describe, expect, it } from 'vitest'
import { ApiError } from '../../api/client.ts'
import { connectionErrorCopy } from './connectionErrorCopy.ts'

describe('connectionErrorCopy', () => {
  it('maps a 429 http error to the "too many requests" hint', () => {
    const copy = connectionErrorCopy(new ApiError('http', 'x', { status: 429 }))
    expect(copy.toLowerCase()).toContain('too many requests')
  })

  it('maps a network error to the connectivity hint', () => {
    const copy = connectionErrorCopy(new ApiError('network', 'x'))
    expect(copy.toLowerCase()).toContain('reach')
  })

  it('maps a 500 http error to the generic copy', () => {
    const copy = connectionErrorCopy(new ApiError('http', 'x', { status: 500 }))
    expect(copy).toBe("Couldn't load connections. Please try again.")
  })

  it('maps a parse error to the generic copy', () => {
    const copy = connectionErrorCopy(new ApiError('parse', 'x'))
    expect(copy).toBe("Couldn't load connections. Please try again.")
  })

  it('maps a plain Error to the generic copy', () => {
    expect(connectionErrorCopy(new Error('boom'))).toBe(
      "Couldn't load connections. Please try again.",
    )
  })

  it('maps a non-Error value to the generic copy without throwing', () => {
    expect(connectionErrorCopy(undefined)).toBe(
      "Couldn't load connections. Please try again.",
    )
    expect(connectionErrorCopy(null)).toBe(
      "Couldn't load connections. Please try again.",
    )
    expect(connectionErrorCopy('nope')).toBe(
      "Couldn't load connections. Please try again.",
    )
  })

  it('never leaks a status code or raw internals (no digits in any copy)', () => {
    const cases: unknown[] = [
      new ApiError('http', 'x', { status: 429 }),
      new ApiError('network', 'x'),
      new ApiError('http', 'x', { status: 500 }),
      new ApiError('parse', 'x'),
      new Error('boom 404'),
      undefined,
    ]
    for (const c of cases) {
      expect(connectionErrorCopy(c)).not.toMatch(/\d/)
    }
  })
})
