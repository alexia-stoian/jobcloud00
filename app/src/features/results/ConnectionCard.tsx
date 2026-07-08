import type { RankedTrip } from '../../lib/scoring/rank.ts'
import { formatDuration } from '../../lib/time/duration.ts'
// --- Phase 9 (Trip Occupancy) wire-in — delete this import to remove ---
import { OccupancyIndicator } from '../occupancy/OccupancyIndicator.tsx'
// --- End Phase 9 (Trip Occupancy) wire-in ---
import { ModeIconGroup } from './ModeIconGroup.tsx'
import { formatChanges, formatClock } from './resultsText.ts'

export interface ConnectionCardProps {
  trip: RankedTrip
  id: string
  selected: boolean
  onSelect: () => void
}

/**
 * A selectable summary for one ranked trip (UI-SPEC §3). A bordered box shows only the
 * departure→arrival times; below the box (unboxed) sit total duration, number of changes, and
 * the distinct mode-icon group. The internal ranking score is NEVER rendered (D-06). Behaves as
 * a `role="option"` co-signalling selection with fill + a red left border + `aria-selected`
 * (never border-color alone).
 */
export function ConnectionCard({ trip, id, selected, onSelect }: ConnectionCardProps) {

  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      className="flex cursor-pointer flex-col gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
    >
      <div
        className={`flex min-h-[44px] items-center justify-center rounded-lg border bg-white p-4 text-[20px] font-semibold text-slate-900 hover:border-slate-300 hover:bg-slate-50 ${
          selected
            ? 'border-l-2 border-l-[#EB0000] border-slate-200 bg-slate-50'
            : 'border-slate-200'
        }`}
      >
        {formatClock(trip.departureTimestamp)} → {formatClock(trip.arrivalTimestamp)}
      </div>

      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center gap-2 text-[14px] text-slate-500">
          <span className="font-semibold text-slate-900">
            {formatDuration(trip.durationMinutes)}
          </span>
          <span aria-hidden>·</span>
          <span>{formatChanges(trip.transfers)}</span>
          {/* --- Phase 9 (Trip Occupancy) wire-in — delete this block to remove --- */}
          <OccupancyIndicator capacity={trip.connection.capacity2nd ?? null} />
          {/* --- End Phase 9 (Trip Occupancy) wire-in --- */}
        </div>

        <div className="flex items-center gap-2">
          <ModeIconGroup connection={trip.connection} transfers={trip.transfers} />
        </div>
      </div>
    </div>
  )
}
