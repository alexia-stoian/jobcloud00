import { useReducer, useState } from 'react'
import type { Station } from '../../api/types.ts'
import type { ConnectionParams } from '../../api/connections.ts'
import { StationInput } from './StationInput.tsx'
import { DateTimePicker } from './DateTimePicker.tsx'
import { SwapButton } from './SwapButton.tsx'
import { ResultsRegion } from '../results/ResultsRegion.tsx'
import { SearchIcon, Spinner } from './icons.tsx'
import {
  canSubmit,
  initialSearchState,
  searchReducer,
  validateSearch,
} from './searchReducer.ts'
import { nowDatetimeLocal } from './datetime.ts'

function toStation(id: string | null, name: string): Station | null {
  return id ? { id, name, coordinate: null, icon: null } : null
}

/**
 * Persistent top search bar (D-01): composes the autocomplete From/To fields,
 * ⇅ swap, separate Date + Leave-at pickers, and the primary Search button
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
  const [loading, setLoading] = useState(false)

  const submittable = canSubmit(state)
  const [datePart = '', timePart = ''] = state.datetime.split('T')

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
    })
  }

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="sticky top-0 z-20 border-b border-slate-200 bg-white shadow-sm"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 md:flex-row md:flex-wrap md:items-start md:gap-6 md:px-8 md:py-6">
          <span className="flex items-center gap-2 md:mr-2 md:self-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#EB0000] to-[#7A0000] text-white shadow-sm shadow-red-900/20 md:h-11 md:w-11">
              <svg
                width={22}
                height={22}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                focusable={false}
              >
                <circle cx="6" cy="7" r="2" />
                <circle cx="18" cy="17" r="2" />
                <path d="M8 7h4a4 4 0 0 1 4 4v6" />
              </svg>
            </span>
            <span className="bg-gradient-to-r from-[#EB0000] via-[#C50000] to-[#7A0000] bg-clip-text text-[22px] font-extrabold tracking-tight text-transparent md:text-[30px]">
              Swiss<span className="font-black">Route</span>
            </span>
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

            <div className="flex flex-col justify-center md:justify-start">
              <span
                aria-hidden
                className="mb-1 hidden text-[14px] leading-tight md:block"
              >
                &nbsp;
              </span>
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

          <div className="flex flex-col gap-2 md:flex-row md:items-start">
            <DateTimePicker
              inputId="date"
              type="date"
              label="Date"
              value={datePart}
              onChange={(value) =>
                dispatch({ type: 'SET_DATETIME', payload: `${value}T${timePart}` })
              }
            />
            <DateTimePicker
              inputId="time"
              type="time"
              label="Leave at"
              value={timePart}
              onChange={(value) =>
                dispatch({ type: 'SET_DATETIME', payload: `${datePart}T${value}` })
              }
            />
            <div className="flex flex-col md:self-stretch">
              <span
                aria-hidden
                className="mb-1 hidden text-[14px] leading-tight md:block"
              >
                &nbsp;
              </span>
              <button
                type="button"
                onClick={() =>
                  dispatch({ type: 'SET_DATETIME', payload: nowDatetimeLocal() })
                }
                className="flex h-11 items-center rounded-lg px-3 text-[14px] font-semibold text-[#EB0000] outline-none hover:bg-[#EB0000]/10 focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
              >
                Now
              </button>
            </div>
          </div>

          <div className="flex items-center md:self-stretch">
            <button
              type="submit"
              aria-label="Search connections"
              aria-disabled={!submittable}
              aria-busy={loading}
              className={`flex h-14 items-center gap-2 rounded-lg bg-[#EB0000] px-9 text-[18px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2 ${
                submittable
                  ? 'hover:bg-[#C50000] active:scale-[0.98]'
                  : 'cursor-not-allowed opacity-50'
              }`}
            >
              {loading ? (
                <Spinner size={22} />
              ) : (
                <SearchIcon size={22} />
              )}
              {loading ? 'Searching…' : 'Search'}
            </button>
          </div>
        </div>
      </form>

      <div className="mx-auto max-w-6xl p-4 md:px-8">
        <ResultsRegion params={submittedParams} onLoadingChange={setLoading} />
      </div>
    </>
  )
}
