import type { Station } from '../../api/types.ts'
import { nowDatetimeLocal } from './datetime.ts'

export interface SearchErrors {
  from?: string
  to?: string
}

export interface SearchState {
  fromId: string | null
  fromName: string
  toId: string | null
  toName: string
  datetime: string
  isArrivalTime: 0 | 1
  errors: SearchErrors
}

export type SearchAction =
  | { type: 'SET_FROM'; payload: Station | null }
  | { type: 'SET_TO'; payload: Station | null }
  | { type: 'SWAP' }
  | { type: 'SET_DATETIME'; payload: string }
  | { type: 'SET_MODE'; payload: 0 | 1 }
  | { type: 'SUBMIT_ATTEMPT' }

// Exact copy sourced from the 03-UI-SPEC Copywriting Contract.
// planner-discipline-allow: Add a starting station.
// planner-discipline-allow: Add a destination.
// planner-discipline-allow: Start and destination must be different.
const MSG_FROM_EMPTY = 'Add a starting station.'
const MSG_TO_EMPTY = 'Add a destination.'
const MSG_SAME = 'Start and destination must be different.'

export function initialSearchState(now?: Date): SearchState {
  return {
    fromId: null,
    fromName: '',
    toId: null,
    toName: '',
    datetime: nowDatetimeLocal(now),
    isArrivalTime: 0,
    errors: {},
  }
}

/** Pure validation returning the exact UI-SPEC copy for each offending field. */
export function validateSearch(state: SearchState): SearchErrors {
  const errors: SearchErrors = {}
  const from = (state.fromId ?? '').trim()
  const to = (state.toId ?? '').trim()
  if (!from) errors.from = MSG_FROM_EMPTY
  if (!to) errors.to = MSG_TO_EMPTY
  if (from && to && from === to) {
    errors.from = MSG_SAME
    errors.to = MSG_SAME
  }
  return errors
}

/** True only when both From and To hold a selected station id (D-12). */
export function canSubmit(state: SearchState): boolean {
  return Boolean(state.fromId) && Boolean(state.toId)
}

function clearError(errors: SearchErrors, field: keyof SearchErrors): SearchErrors {
  const next = { ...errors }
  delete next[field]
  return next
}

export function searchReducer(
  state: SearchState,
  action: SearchAction,
): SearchState {
  switch (action.type) {
    case 'SET_FROM':
      return {
        ...state,
        fromId: action.payload?.id ?? null,
        fromName: action.payload?.name ?? '',
        errors: clearError(state.errors, 'from'),
      }
    case 'SET_TO':
      return {
        ...state,
        toId: action.payload?.id ?? null,
        toName: action.payload?.name ?? '',
        errors: clearError(state.errors, 'to'),
      }
    case 'SWAP':
      return {
        ...state,
        fromId: state.toId,
        fromName: state.toName,
        toId: state.fromId,
        toName: state.fromName,
      }
    case 'SET_DATETIME':
      return { ...state, datetime: action.payload }
    case 'SET_MODE':
      return { ...state, isArrivalTime: action.payload }
    case 'SUBMIT_ATTEMPT':
      return { ...state, errors: validateSearch(state) }
    default:
      return state
  }
}
