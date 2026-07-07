import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { locations } from '../../api/locations.ts'
import type { Station } from '../../api/types.ts'

export type AutocompleteStatus =
  | 'idle'
  | 'min-chars'
  | 'loading'
  | 'empty'
  | 'error'
  | 'success'

export interface UseStationAutocompleteResult {
  suggestions: Station[]
  status: AutocompleteStatus
}

const MIN_CHARS = 2
const DEBOUNCE_MS = 300

/**
 * Debounced station autocomplete over the Phase 1 `locations()` API (D-04).
 * The raw `query` is debounced by 300ms into `debouncedQuery`; the TanStack
 * Query only fires once the debounced value has ≥2 non-space chars, protecting
 * the ~1000 req/day quota. Cancellation/dedup of superseded queries is handled
 * by TanStack Query via the query key — no hand-rolled AbortController.
 */
export function useStationAutocomplete(
  query: string,
): UseStationAutocompleteResult {
  const [debouncedQuery, setDebouncedQuery] = useState('')

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQuery(query), DEBOUNCE_MS)
    return () => clearTimeout(handle)
  }, [query])

  const enabled = debouncedQuery.trim().length >= MIN_CHARS

  const result = useQuery({
    queryKey: ['locations', debouncedQuery],
    queryFn: () => locations(debouncedQuery),
    enabled,
  })

  const suggestions = result.data ?? []

  let status: AutocompleteStatus
  if (query.trim().length < MIN_CHARS) {
    status = 'min-chars'
  } else if (result.isError) {
    status = 'error'
  } else if (result.isSuccess) {
    status = suggestions.length === 0 ? 'empty' : 'success'
  } else {
    status = 'loading'
  }

  return { suggestions, status }
}
