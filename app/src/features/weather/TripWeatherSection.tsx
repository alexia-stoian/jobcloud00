import { useState } from 'react'
import type { Connection } from '../../api/types.ts'
import { formatClock } from '../results/resultsText.ts'
import { useTripWeather } from './useTripWeather.ts'
import { weatherLook } from './weatherCode.ts'

export interface TripWeatherSectionProps {
  connection: Connection
}

/**
 * Collapsible "Show weather" affordance rendered beside the map button (RESULT-WEATHER). Starts
 * collapsed; pressing the button fetches (on demand) and reveals the current weather for the trip's
 * main waypoints — the departure city of each transport mode plus the destination. Fully
 * self-contained so the whole Phase 7 weather feature can be removed by deleting `features/weather/`
 * and this component's single mount point in DetailPanel.
 */
export function TripWeatherSection({ connection }: TripWeatherSectionProps) {
  const [open, setOpen] = useState(false)
  const { data, isPending, isError, refetch } = useTripWeather(connection, open)

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#EB0000] px-4 py-2 text-[14px] font-semibold text-[#EB0000] outline-none hover:bg-[#EB0000] hover:text-white focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
      >
        {open ? 'Hide weather' : 'Show weather'}
      </button>

      {open && (
        <div className="rounded-lg border border-slate-200 p-3">
          {isError && (
            <div className="flex flex-col items-start gap-2">
              <p className="text-[14px] text-[#B80000]">Couldn't load weather.</p>
              <button
                type="button"
                onClick={() => {
                  void refetch()
                }}
                className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#EB0000] px-3 py-1.5 text-[13px] font-semibold text-[#EB0000] outline-none hover:bg-[#EB0000] hover:text-white focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
              >
                Try again
              </button>
            </div>
          )}
          {!isError && isPending && (
            <p aria-live="polite" className="text-[14px] text-slate-500">
              Loading weather…
            </p>
          )}
          {!isError && !isPending && data && data.length === 0 && (
            <p className="text-[14px] text-slate-500">No weather available for this trip.</p>
          )}
          {!isError && !isPending && data && data.length > 0 && (
            <>
              <p className="mb-2 text-[12px] text-slate-500">
                Weather forecast for main stops
              </p>
              <ul className="flex flex-col gap-2">
                {data.map((w, i) => {
                  const look = weatherLook(w.weatherCode)
                  return (
                    <li
                      key={`${w.latitude}-${w.longitude}-${i}`}
                      className="flex items-center justify-between gap-3 text-[14px]"
                    >
                      <span className="flex items-center gap-2 text-slate-900">
                        <span aria-hidden className="text-[18px]">
                          {look.emoji}
                        </span>
                        <span className="flex flex-col">
                          <span className="font-medium">{w.name}</span>
                          {w.timestamp !== null && (
                            <span className="text-[12px] text-slate-500">
                              at {formatClock(w.timestamp)}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="text-slate-500">
                        {w.temperatureC !== null && (
                          <span className="font-semibold text-slate-900">
                            {Math.round(w.temperatureC)}°C
                          </span>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  )
}
