/**
 * Pure, React-free, api-free duration/time core (ARCHITECTURE.md domain-core boundary).
 *
 * Callers in later phases pass in the raw numeric epoch fields off a Checkpoint —
 * this module imports NOTHING from `api/` so the time core stays a primitive-based
 * domain core independent of the network layer.
 */

/**
 * Sentinel returned instead of throwing when a duration cannot be computed
 * (null/invalid inputs). It is `NaN`, so callers branch with `Number.isNaN(...)`.
 */
export const DURATION_UNAVAILABLE = Number.NaN

/**
 * Duration of a leg/journey in whole minutes, derived from the numeric epoch-SECOND
 * timestamps the API provides (D-09) — NOT the non-standard "00d01:55:00" string.
 * Because both inputs are absolute epoch instants, the subtraction is timezone- and
 * DST-independent. Returns {@link DURATION_UNAVAILABLE} (never throws) on bad input.
 */
export function computeDurationMinutes(
  departureTimestamp: number | null | undefined,
  arrivalTimestamp: number | null | undefined,
): number {
  if (
    departureTimestamp === null ||
    departureTimestamp === undefined ||
    arrivalTimestamp === null ||
    arrivalTimestamp === undefined ||
    Number.isNaN(departureTimestamp) ||
    Number.isNaN(arrivalTimestamp)
  ) {
    return DURATION_UNAVAILABLE
  }
  return Math.round((arrivalTimestamp - departureTimestamp) / 60)
}

/**
 * Parse an API datetime string, normalizing the colon-less timezone offset the API
 * returns (e.g. `+0200` -> `+02:00`) so native `Date` parses it to the correct
 * absolute instant regardless of the host timezone (D-09). The embedded offset makes
 * the result Europe/Zurich-correct without hand-rolled zone math.
 */
export function parseApiDateTime(iso: string): Date {
  const normalized = iso.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')
  return new Date(normalized)
}

/**
 * Human-readable duration for display. Renders `1h 55min`, or `45min` under an hour.
 * Returns an em dash for the unavailable sentinel.
 */
export function formatDuration(minutes: number): string {
  if (Number.isNaN(minutes)) return '—'
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  const mins = total % 60
  if (hours === 0) return `${mins}min`
  return `${hours}h ${mins.toString().padStart(2, '0')}min`
}

/**
 * Parse the API `duration` string (`^(\d+)d(\d{2}):(\d{2}):(\d{2})$`) to minutes.
 * DISPLAY FALLBACK ONLY — ranking math must use {@link computeDurationMinutes} on
 * the epoch timestamps. Returns {@link DURATION_UNAVAILABLE} on a malformed string.
 */
export function parseDurationString(duration: string): number {
  const match = /^(\d+)d(\d{2}):(\d{2}):(\d{2})$/.exec(duration)
  if (!match) return DURATION_UNAVAILABLE
  const days = Number(match[1])
  const hours = Number(match[2])
  const minutes = Number(match[3])
  return days * 24 * 60 + hours * 60 + minutes
}
