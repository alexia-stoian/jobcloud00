import { occupancyLook } from './occupancyLook.ts'

/**
 * Phase 9 deletable occupancy indicator: remove this file with the occupancy feature.
 */
export function OccupancyIndicator({ capacity }: { capacity: number | null | undefined }) {
  const look = occupancyLook(capacity)
  if (!look) return null

  return (
    <span
      aria-label={look.label}
      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[13px] font-medium text-slate-600"
    >
      <span aria-hidden="true" className="text-slate-500">
        {look.icon}
      </span>
      <span className="sr-only">{look.label}</span>
    </span>
  )
}
