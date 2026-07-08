import { describe, expect, it } from 'vitest'
import type { ConnectionParams } from '../../api/connections.ts'
import { deriveStatus } from './deriveStatus.ts'

const PARAMS: ConnectionParams = { from: 'A', to: 'B' }

describe('deriveStatus', () => {
  it("returns 'idle' when params is null regardless of other flags", () => {
    expect(deriveStatus(null, false, false, 0)).toBe('idle')
    // Ordering guard: enabled:false ⇒ isPending true, but idle must win (Pitfall 1).
    expect(deriveStatus(null, true, false, 0)).toBe('idle')
    expect(deriveStatus(null, true, true, 5)).toBe('idle')
  })

  it("returns 'error' when params set and isError (error beats pending)", () => {
    expect(deriveStatus(PARAMS, false, true, 0)).toBe('error')
    expect(deriveStatus(PARAMS, true, true, 0)).toBe('error')
  })

  it("returns 'loading' when params set, not error, and isPending", () => {
    expect(deriveStatus(PARAMS, true, false, 0)).toBe('loading')
  })

  it("returns 'empty' when params set, resolved, and count === 0", () => {
    expect(deriveStatus(PARAMS, false, false, 0)).toBe('empty')
  })

  it("returns 'ready' when params set, resolved, and count > 0", () => {
    expect(deriveStatus(PARAMS, false, false, 3)).toBe('ready')
  })
})
