import { useQuery } from '@tanstack/react-query'
import type { ConnectionParams } from '../../api/connections.ts'
import { fetchConnectionWindow } from './fetchConnectionWindow.ts'

/**
 * TanStack Query wrapper over {@link fetchConnectionWindow} (RESIL-02, D-02). Keying on the
 * search params makes every distinct search exactly ONE cache entry, so an identical re-submit
 * within staleTime is served from cache with zero additional API calls. Disabled when params
 * is null. Ranking is NOT done here — 04-02's useConnections owns the memoized rank.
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
  })
}
