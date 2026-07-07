import { describe, expect, it } from 'vitest'
import type { Station } from '../../api/types.ts'
import { nowDatetimeLocal } from './datetime.ts'
import {
  canSubmit,
  initialSearchState,
  searchReducer,
  validateSearch,
  type SearchState,
} from './searchReducer.ts'

const station = (id: string, name: string): Station => ({
  id,
  name,
  coordinate: null,
  icon: 'train',
})

const zurich = station('8503000', 'Zürich HB')
const bern = station('8507000', 'Bern')

function base(overrides: Partial<SearchState> = {}): SearchState {
  return { ...initialSearchState(new Date(2026, 6, 7, 16, 5)), ...overrides }
}

describe('initialSearchState', () => {
  it('seeds datetime with nowDatetimeLocal(now) (default-to-now, D-08/SC3)', () => {
    const now = new Date(2026, 6, 7, 16, 5)
    expect(initialSearchState(now).datetime).toBe(nowDatetimeLocal(now))
  })

  it('starts with null ids, Leave mode (0), and no errors', () => {
    const s = initialSearchState(new Date(2026, 6, 7, 16, 5))
    expect(s.fromId).toBeNull()
    expect(s.toId).toBeNull()
    expect(s.isArrivalTime).toBe(0)
    expect(s.errors).toEqual({})
  })
})

describe('searchReducer', () => {
  it('SET_FROM stores id + name; null clears both', () => {
    let s = searchReducer(base(), { type: 'SET_FROM', payload: zurich })
    expect(s.fromId).toBe('8503000')
    expect(s.fromName).toBe('Zürich HB')
    s = searchReducer(s, { type: 'SET_FROM', payload: null })
    expect(s.fromId).toBeNull()
    expect(s.fromName).toBe('')
  })

  it('SET_TO behaves symmetrically', () => {
    let s = searchReducer(base(), { type: 'SET_TO', payload: bern })
    expect(s.toId).toBe('8507000')
    expect(s.toName).toBe('Bern')
    s = searchReducer(s, { type: 'SET_TO', payload: null })
    expect(s.toId).toBeNull()
    expect(s.toName).toBe('')
  })

  it('SWAP exchanges (fromId, fromName) with (toId, toName) in a single action (D-10)', () => {
    const s = base({
      fromId: '8503000',
      fromName: 'Zürich HB',
      toId: '8507000',
      toName: 'Bern',
    })
    const swapped = searchReducer(s, { type: 'SWAP' })
    expect(swapped.fromId).toBe('8507000')
    expect(swapped.fromName).toBe('Bern')
    expect(swapped.toId).toBe('8503000')
    expect(swapped.toName).toBe('Zürich HB')
  })

  it('SET_DATETIME updates datetime; SET_MODE sets isArrivalTime', () => {
    let s = searchReducer(base(), {
      type: 'SET_DATETIME',
      payload: '2026-08-01T09:30',
    })
    expect(s.datetime).toBe('2026-08-01T09:30')
    s = searchReducer(s, { type: 'SET_MODE', payload: 1 })
    expect(s.isArrivalTime).toBe(1)
  })

  it('SUBMIT_ATTEMPT with empty fromId yields errors.from = "Add a starting station."', () => {
    const s = searchReducer(base({ toId: '8507000' }), { type: 'SUBMIT_ATTEMPT' })
    expect(s.errors.from).toBe('Add a starting station.')
  })

  it('SUBMIT_ATTEMPT with empty toId yields errors.to = "Add a destination."', () => {
    const s = searchReducer(base({ fromId: '8503000' }), {
      type: 'SUBMIT_ATTEMPT',
    })
    expect(s.errors.to).toBe('Add a destination.')
  })

  it('SUBMIT_ATTEMPT with identical ids yields the different-stations message (D-11)', () => {
    const s = searchReducer(base({ fromId: '8503000', toId: '8503000' }), {
      type: 'SUBMIT_ATTEMPT',
    })
    expect(s.errors.from).toBe('Start and destination must be different.')
    expect(s.errors.to).toBe('Start and destination must be different.')
  })

  it('SUBMIT_ATTEMPT with two distinct ids yields no errors', () => {
    const s = searchReducer(base({ fromId: '8503000', toId: '8507000' }), {
      type: 'SUBMIT_ATTEMPT',
    })
    expect(s.errors).toEqual({})
  })

  it('changing a field clears that field existing error (no nagging)', () => {
    const withError = searchReducer(base({ toId: '8507000' }), {
      type: 'SUBMIT_ATTEMPT',
    })
    expect(withError.errors.from).toBe('Add a starting station.')
    const cleared = searchReducer(withError, {
      type: 'SET_FROM',
      payload: zurich,
    })
    expect(cleared.errors.from).toBeUndefined()
  })
})

describe('canSubmit', () => {
  it('is true only when both ids are present (D-12)', () => {
    expect(canSubmit(base())).toBe(false)
    expect(canSubmit(base({ fromId: '8503000' }))).toBe(false)
    expect(canSubmit(base({ toId: '8507000' }))).toBe(false)
    expect(canSubmit(base({ fromId: '8503000', toId: '8507000' }))).toBe(true)
  })
})

describe('validateSearch', () => {
  it('returns an empty object for two distinct stations', () => {
    expect(
      validateSearch(base({ fromId: '8503000', toId: '8507000' })),
    ).toEqual({})
  })
})
