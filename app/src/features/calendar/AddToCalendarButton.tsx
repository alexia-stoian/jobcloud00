import type { RankedTrip } from '../../lib/scoring/rank.ts'
import { buildTripIcs } from './buildTripIcs.ts'
import { downloadIcs } from './downloadIcs.ts'

/**
 * Phase 10 deletable calendar export button: remove `features/calendar/` plus its marked DetailPanel
 * mount to delete the entire .ics download feature.
 */
export function AddToCalendarButton({ trip }: { trip: RankedTrip }) {
  return (
    <button
      type="button"
      onClick={() => downloadIcs('swissroute-trip.ics', buildTripIcs(trip))}
      className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#EB0000] px-4 py-2 text-[14px] font-semibold text-[#EB0000] outline-none hover:bg-[#EB0000] hover:text-white focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
    >
      Add to calendar
    </button>
  )
}
