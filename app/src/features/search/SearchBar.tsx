import { useReducer, useState } from 'react'
import type { Station } from '../../api/types.ts'
import type { ConnectionParams } from '../../api/connections.ts'
import { StationInput } from './StationInput.tsx'
import { DateTimePicker } from './DateTimePicker.tsx'
import { LeaveArriveToggle } from './LeaveArriveToggle.tsx'
import { SwapButton } from './SwapButton.tsx'
import { ResultsRegion } from '../results/ResultsRegion.tsx'
import { SearchIcon } from './icons.tsx'
import {
  canSubmit,
  initialSearchState,
  searchReducer,
  validateSearch,
} from './searchReducer.ts'

function toStation(id: string | null, name: string): Station | null {
  return id ? { id, name, coordinate: null, icon: null } : null
}

/**
 * Persistent top search bar (D-01): composes the autocomplete From/To fields,
 * ⇅ swap, datetime picker, Leave/Arrive toggle, and the primary Search button
 * over a useReducer-backed form (D-13). On a valid submit it forwards the
 * connection params to the ranked ResultsRegion (master-detail results UI).
 */
export function SearchBar() {
  const [state, dispatch] = useReducer(
    searchReducer,
    undefined,
    () => initialSearchState(),
  )
  const [submittedParams, setSubmittedParams] = useState<ConnectionParams | null>(
    null,
  )

  const submittable = canSubmit(state)

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    dispatch({ type: 'SUBMIT_ATTEMPT' })
    const errors = validateSearch(state)
    if (Object.keys(errors).length > 0) {
      setSubmittedParams(null)
      return
    }
    const [date = '', time = ''] = state.datetime.split('T')
    setSubmittedParams({
      from: state.fromId ?? '',
      to: state.toId ?? '',
      date,
      time,
      isArrivalTime: state.isArrivalTime,
    })
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="sticky top-0 z-20 border-b border-slate-200 bg-white shadow-sm"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 md:flex-row md:flex-wrap md:items-start md:gap-6 md:px-8 md:py-6">
          <span className="text-[20px] font-semibold text-[#EB0000] md:self-center md:text-[28px]">
            SwissRoute
          </span>

          <div className="flex flex-1 flex-col gap-2 md:flex-row md:items-start md:gap-2">
            <div className="flex-1">
              <StationInput
                label="From"
                inputId="from"
                placeholder="Start station"
                selectedStation={toStation(state.fromId, state.fromName)}
                onSelect={(station) =>
                  dispatch({ type: 'SET_FROM', payload: station })
                }
              />
              {state.errors.from && (
                <p className="mt-1 text-[16px] text-[#B80000]">
                  {state.errors.from}
                </p>
              )}
            </div>

            <div className="flex justify-center pt-6 md:pt-7">
              <SwapButton onClick={() => dispatch({ type: 'SWAP' })} />
            </div>

            <div className="flex-1">
              <StationInput
                label="To"
                inputId="to"
                placeholder="Destination station"
                selectedStation={toStation(state.toId, state.toName)}
                onSelect={(station) =>
                  dispatch({ type: 'SET_TO', payload: station })
                }
              />
              {state.errors.to && (
                <p className="mt-1 text-[16px] text-[#B80000]">
                  {state.errors.to}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 md:flex-row md:items-end">
            <DateTimePicker
              inputId="when"
              value={state.datetime}
              onChange={(value) =>
                dispatch({ type: 'SET_DATETIME', payload: value })
              }
            />
            <div className="flex items-end pb-0.5">
              <LeaveArriveToggle
                value={state.isArrivalTime}
                onChange={(value) =>
                  dispatch({ type: 'SET_MODE', payload: value })
                }
              />
            </div>
          </div>

          <div className="flex items-end md:pb-0.5">
            <button
              type="submit"
              aria-label="Search connections"
              aria-disabled={!submittable}
              className={`flex h-11 items-center gap-2 rounded-lg bg-[#EB0000] px-6 text-[16px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2 ${
                submittable
                  ? 'hover:bg-[#C50000] active:scale-[0.98]'
                  : 'cursor-not-allowed opacity-50'
              }`}
            >
              <SearchIcon size={18} />
              Search
            </button>
          </div>
        </div>
      </form>

      <div className="mx-auto max-w-6xl p-4 md:px-8">
        <ResultsRegion params={submittedParams} />
      </div>
    </>
  )
}
