import type { ModeClass } from '../../lib/scoring/modes.ts'
import type { RankedTrip } from '../../lib/scoring/rank.ts'
import { connectionKey } from './connectionKey.ts'

/** Stable DOM id for a trip's option element (derived from its dedup key). */
export function connectionCardId(trip: RankedTrip): string {
  return `trip-${connectionKey(trip.connection).replace(/[^a-zA-Z0-9]/g, '-')}`
}

/** Human-readable mode labels for screen-reader/aria copy (UI-SPEC §4). */
export const MODE_LABEL: Record<ModeClass, string> = {
  TRAIN: 'Train',
  BUS: 'Bus',
  TRAM: 'Tram',
  METRO: 'Metro',
  BOAT: 'Boat',
  CABLE: 'Cable car',
  OTHER: 'Other',
}

/** `0 changes` / `1 change` / `N changes` (Copywriting Contract). */
export function formatChanges(transfers: number): string {
  return `${transfers} ${transfers === 1 ? 'change' : 'changes'}`
}

/** `1 mode` / `2 modes` (Copywriting Contract). */
export function formatModes(count: number): string {
  return `${count} ${count === 1 ? 'mode' : 'modes'}`
}

/** `HH:MM` in Europe/Zurich for an epoch-second timestamp; em dash when null. */
export function formatClock(epochSeconds: number | null): string {
  if (epochSeconds === null) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Zurich',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(epochSeconds * 1000))
}

/** `YYYY-MM-DD` in Europe/Zurich — stable key for grouping trips by calendar day. */
export function zurichDayKey(epochSeconds: number | null): string | null {
  if (epochSeconds === null) return null
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(epochSeconds * 1000))
}

/** Human day label like `Tue 8 Jul` in Europe/Zurich; em dash when null. */
export function formatDayLabel(epochSeconds: number | null): string {
  if (epochSeconds === null) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Zurich',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(epochSeconds * 1000))
}
