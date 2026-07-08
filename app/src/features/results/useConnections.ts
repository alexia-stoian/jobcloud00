import { useMemo } from 'react'
import type { ConnectionParams } from '../../api/connections.ts'
import { rankConnections, type RankedTrip } from '../../lib/scoring/rank.ts'
import { useConnectionWindow } from './useConnectionWindow.ts'

export interface UseConnectionsResult {
  best: RankedTrip | null
  all: RankedTrip[]
  isPending: boolean
  isError: boolean
  error: unknown // ApiError at runtime
  isFetching: boolean
  refetch: () => void
}

/**
 * Ranks the entire de-duplicated ±12h window as ONE set (D-03): composes
 * {@link useConnectionWindow} with a `useMemo(rankConnections)` keyed on the fetched window,
 * so `best` is the single global best across the whole window and `all` is chronological.
 * Ranking runs once per fetched window, not on unrelated re-renders.
 */
export function useConnections(params: ConnectionParams | null): UseConnectionsResult {
  const windowQuery = useConnectionWindow(params)

  const ranked = useMemo(
    () => rankConnections(windowQuery.data ?? []),
    [windowQuery.data],
  )

  return {
    best: ranked.best,
    all: ranked.all,
    isPending: windowQuery.isPending,
    isError: windowQuery.isError,
    error: windowQuery.error,
    isFetching: windowQuery.isFetching,
    refetch: () => {
      void windowQuery.refetch()
    },
  }
}
