import type { ConnectionParams } from '../../api/connections.ts'

/** The five mutually-exclusive states the results region can render (D-01). */
export type ResultsStatus = 'idle' | 'loading' | 'error' | 'empty' | 'ready'

/**
 * Collapses TanStack Query flags + the ranked count into a single exhaustive
 * discriminant so the five states are provably mutually exclusive (D-01).
 *
 * Order is load-bearing: `idle` is evaluated FIRST because with
 * `enabled: params !== null`, TanStack v5 reports `isPending === true` while
 * `fetchStatus === 'idle'` (nothing is actually loading). Checking pending first
 * would flash a skeleton before the user ever searches (RESEARCH Pitfall 1).
 * Then `error` beats `loading`, and a resolved response with zero connections
 * (including a 200-with-null resolution) maps to `empty`, not `error`.
 */
export function deriveStatus(
  params: ConnectionParams | null,
  isPending: boolean,
  isError: boolean,
  count: number,
): ResultsStatus {
  if (params === null) return 'idle'
  if (isError) return 'error'
  if (isPending) return 'loading'
  return count === 0 ? 'empty' : 'ready'
}
