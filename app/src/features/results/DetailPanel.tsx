import type { RankedTrip } from '../../lib/scoring/rank.ts'
import { formatDuration } from '../../lib/time/duration.ts'
import { ModeIconGroup } from './ModeIconGroup.tsx'
import { LegList } from './LegList.tsx'
import { formatChanges, formatClock, formatModes } from './resultsText.ts'

export interface DetailPanelProps {
  trip: RankedTrip
}

/**
 * Detail view for the selected trip (UI-SPEC §6). Header: trip time range, total duration + N
 * changes, the mode-icon group, and the "Fastest" badge when the selected trip is best. Then a
 * `Details` section header and the {@link LegList} rendering the trip's breakdown. Labelled region
 * (aria-label = trip time range). The internal score is never rendered (D-06).
 */
export function DetailPanel({ trip }: DetailPanelProps) {
  const timeRange = `${formatClock(trip.departureTimestamp)} → ${formatClock(trip.arrivalTimestamp)}`

  return (
    <section aria-label={timeRange} className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <h2 className="text-[20px] font-semibold text-slate-900">{timeRange}</h2>
        <div className="flex items-center gap-2 text-[14px] text-slate-500">
          <span className="font-semibold text-slate-900">
            {formatDuration(trip.durationMinutes)}
          </span>
          <span aria-hidden>·</span>
          <span>{formatChanges(trip.transfers)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <ModeIconGroup connection={trip.connection} transfers={trip.transfers} />
          {trip.isBest && (
            <span className="flex items-center gap-2">
              <span className="rounded-full bg-[#EB0000] px-2 py-0.5 text-[14px] font-semibold text-white">
                Fastest
              </span>
              <span className="text-[14px] text-slate-500">
                {formatModes(trip.distinctTypes)}
              </span>
            </span>
          )}
        </div>
      </header>

      <div className="flex flex-col gap-2">
        <h3 className="text-[14px] font-semibold text-slate-900">Details</h3>
        <LegList breakdown={trip.breakdown} />
      </div>
    </section>
  )
}
