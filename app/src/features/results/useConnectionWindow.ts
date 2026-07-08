import { useQuery } from '@tanstack/react-query'
import type { ConnectionParams } from '../../api/connections.ts'
import { ApiError } from '../../api/client.ts'
import { fetchConnectionWindow } from './fetchConnectionWindow.ts'

/**
 * TanStack Query wrapper over {@link fetchConnectionWindow} (RESIL-02, D-02). Keying on the
 * search params makes every distinct search exactly ONE cache entry, so an identical re-submit
 * within staleTime is served from cache with zero additional API calls. Disabled when params
 * is null. Ranking is NOT done here — 04-02's useConnections owns the memoized rank.
 *
 * A single window fetch already fans out to up to 24 API calls (MAX_CALLS_PER_DIRECTION × 2),
 * so a blind default `retry: 3` could multiply that toward ~96 calls against the ~1000 req/day
 * budget. The `retry` predicate keeps auto-retry quota-safe (D-05): 4xx (incl. 429) never
 * auto-retries, and network/5xx retries at most once. The deliberate user Retry button
 * (refetch) is the primary recovery path.
 */
export function useConnectionWindow(params: ConnectionParams | null) {
  return useQuery({
    queryKey: [
      'connections-window',
      params?.from,
      params?.to,
      params?.date,
      params?.time,
      params?.isArrivalTime,
    ],
    queryFn: () => fetchConnectionWindow(params as ConnectionParams),
    enabled: params !== null,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.kind === 'http') {
        const s = error.status ?? 0
        if (s >= 400 && s < 500) return false // never retry 4xx incl. 429 → respect quota
      }
      return failureCount < 1 // at most ONE auto-retry for network/5xx
    },
  })
}
