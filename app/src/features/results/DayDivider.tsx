import { formatDayLabel } from './resultsText.ts'

export interface DayDividerProps {
  /** Epoch seconds of the last trip on the earlier day (rendered above the line). */
  beforeEpoch: number | null
  /** Epoch seconds of the first trip on the next day (rendered below the line). */
  afterEpoch: number | null
}

/**
 * Calendar-day boundary marker inserted between two connection cards whose
 * departures fall on different Europe/Zurich days. The earlier day's date sits
 * above a red rule and the next day's date sits below it, so a ±12h window that
 * crosses midnight reads clearly.
 */
export function DayDivider({ beforeEpoch, afterEpoch }: DayDividerProps) {
  return (
    <div className="flex flex-col gap-0.5" role="separator" aria-hidden>
      <span className="text-right text-[12px] font-semibold text-slate-500">
        {formatDayLabel(beforeEpoch)}
      </span>
      <span className="h-0.5 w-full rounded bg-[#EB0000]" />
      <span className="text-left text-[12px] font-semibold text-slate-900">
        {formatDayLabel(afterEpoch)}
      </span>
    </div>
  )
}
