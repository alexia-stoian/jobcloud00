/**
 * Phase 8 Trip Realtime helpers are isolated for easy deletion with the realtime feature.
 */
export function formatDelay(delayMinutes: number | null | undefined): string | null {
  if (typeof delayMinutes !== 'number' || delayMinutes <= 0) return null
  return `+${delayMinutes}′`
}