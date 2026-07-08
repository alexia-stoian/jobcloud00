import type { Connection } from '../../api/types.ts'

/**
 * Stable de-duplication key for a connection (D-02): first-section departure +
 * last-section arrival + line. Overlapping window pages re-return boundary
 * connections; keying a Map on this collapses them to a single entry.
 *
 * Falls back through sections[0]/sections.at(-1) and the 'x'/'w' sentinels so a
 * connection with null top-level timestamps or no journey still gets a key.
 */
export function connectionKey(c: Connection): string {
  const dep =
    c.from.departureTimestamp ?? c.sections[0]?.departure.departureTimestamp ?? 'x'
  const arr =
    c.to.arrivalTimestamp ?? c.sections.at(-1)?.arrival.arrivalTimestamp ?? 'x'
  const line = c.sections[0]?.journey?.name ?? c.sections[0]?.journey?.category ?? 'w'
  return `${dep}|${arr}|${line}`
}
