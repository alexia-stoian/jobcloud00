/**
 * THROWAWAY / DISPOSABLE — verification scaffolding only (D-14).
 * Phase 4 REPLACES this entirely with the real ranked results UI. Do NOT invest
 * in styling, ranking, or per-leg detail here. Only SearchBar imports it.
 */
import { useQuery } from '@tanstack/react-query'
import { connections, type ConnectionParams } from '../../api/connections.ts'

export interface DebugResultsProps {
  params: ConnectionParams | null
}

export function DebugResults({ params }: DebugResultsProps) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['connections', params],
    queryFn: () => connections(params as ConnectionParams),
    enabled: params !== null,
  })

  if (params === null) return null
  if (isPending) return <p>Loading…</p>
  if (isError) return <p>Could not load connections.</p>

  return (
    <ul data-testid="debug-results">
      {data.map((c, i) => (
        <li key={i}>
          {c.from.departure} — {c.to.arrival} — {c.duration}
        </li>
      ))}
    </ul>
  )
}
