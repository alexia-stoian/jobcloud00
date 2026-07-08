import type { ModeClass } from '../../lib/scoring/modes.ts'

/** Human-readable mode labels for screen-reader/aria copy (UI-SPEC §4). */
export const MODE_LABEL: Record<ModeClass, string> = {
  TRAIN: 'Train',
  BUS: 'Bus',
  TRAM: 'Tram',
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
