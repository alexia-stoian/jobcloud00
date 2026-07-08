import type { RankedTrip } from '../../lib/scoring/rank.ts'
import { formatDuration } from '../../lib/time/duration.ts'
import { ModeIconGroup } from './ModeIconGroup.tsx'
import { LegList } from './LegList.tsx'
import { formatChanges, formatClock } from './resultsText.ts'
// --- Phase 6 (Trip Map) wire-in — delete this import + the <TripMapSection> below to remove ---
import { TripMapSection } from '../map/TripMapSection.tsx'
// --- Phase 7 (Trip Weather) wire-in — delete this import + the <TripWeatherSection> below to remove ---
import { TripWeatherSection } from '../weather/TripWeatherSection.tsx'
// --- Phase 10 (Trip Calendar) wire-in — delete this import + the block below to remove ---
import { AddToCalendarButton } from '../calendar/AddToCalendarButton.tsx'
// --- Phase 6/7 wire-in: per-panel ErrorBoundary isolation (D-07) — removed with the block below ---
import { ErrorBoundary } from '../../ui/ErrorBoundary.tsx'

export interface DetailPanelProps {
  trip: RankedTrip
}

/**
 * Detail view for the selected trip (UI-SPEC §6). Header: trip time range, total duration + N
 * changes, and the mode-icon group. Then a `Details` section header and the {@link LegList}
 * rendering the trip's breakdown. Labelled region (aria-label = trip time range). The internal
 * score is never rendered (D-06).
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
        <div className="flex items-center gap-2">
          <ModeIconGroup connection={trip.connection} transfers={trip.transfers} />
        </div>
      </header>

      <div className="flex flex-col gap-2">
        <h3 className="text-[14px] font-semibold text-slate-900">Details</h3>
        <LegList breakdown={trip.breakdown} connection={trip.connection} /> {/* connection prop = Phase 8 realtime wire-in */}
      </div>

      {/* --- Phase 6 (Trip Map) + Phase 7 (Trip Weather): action buttons below the details. --- */}
      <div className="flex flex-wrap items-start gap-3">
        {/* Phase 6 (Trip Map): delete this block to remove. */}
        <div className="min-w-[260px] flex-1">
          <ErrorBoundary
            fallback={<p className="text-[14px] text-slate-500">Map isn't available right now.</p>}
          >
            <TripMapSection connection={trip.connection} />
          </ErrorBoundary>
        </div>
        {/* Phase 7 (Trip Weather): delete this block to remove. */}
        <div className="min-w-[260px] flex-1">
          <ErrorBoundary
            fallback={
              <p className="text-[14px] text-slate-500">Weather isn't available right now.</p>
            }
          >
            <TripWeatherSection connection={trip.connection} />
          </ErrorBoundary>
        </div>
        {/* Phase 10 (Trip Calendar): delete this block to remove. */}
        <div className="min-w-[260px] flex-1">
          <AddToCalendarButton trip={trip} />
        </div>
      </div>
    </section>
  )
}
