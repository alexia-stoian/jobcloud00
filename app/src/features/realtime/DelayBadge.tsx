/**
 * Phase 8 Trip Realtime badge is self-contained so deleting the realtime feature is surgical.
 */
import { formatDelay } from './delayInfo.ts'

export function DelayBadge({
  delayMinutes,
}: {
  delayMinutes: number | null | undefined
}) {
  const label = formatDelay(delayMinutes)
  if (label === null) return null

  return <span className="text-[13px] font-semibold text-[#EB0000]">{label}</span>
}