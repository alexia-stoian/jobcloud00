import { QueryClient } from '@tanstack/react-query'

/**
 * Default cache lifetimes tuned for the transport.opendata.ch ~1000 req/day/IP
 * quota (RESIL-02, D-08). Identical reads within staleTime are served from cache
 * and deduped instead of re-hitting the rate-limited API.
 */
export const DEFAULT_STALE_TIME = 60_000
export const DEFAULT_GC_TIME = 5 * 60_000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: DEFAULT_STALE_TIME,
      gcTime: DEFAULT_GC_TIME,
      refetchOnWindowFocus: false,
    },
  },
})
