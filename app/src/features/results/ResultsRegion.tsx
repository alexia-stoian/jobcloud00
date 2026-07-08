import { useEffect, useRef, useState } from 'react'
import type { ConnectionParams } from '../../api/connections.ts'
import { useConnections } from './useConnections.ts'
import { ResultsList } from './ResultsList.tsx'
import { DetailPanel } from './DetailPanel.tsx'
import { connectionCardId } from './resultsText.ts'
import { zurichWallClockToEpoch } from './fetchConnectionWindow.ts'
import { deriveStatus } from './deriveStatus.ts'
import { ResultsListSkeleton } from './ResultsListSkeleton.tsx'
import { connectionErrorCopy } from './connectionErrorCopy.ts'

export interface ResultsRegionProps {
  params: ConnectionParams | null
  /** Notifies the parent (SearchBar) while the initial connection query is in flight. */
  onLoadingChange?: (loading: boolean) => void
}

type ViewMode = 'list' | 'detail'

/**
 * Master-detail results experience (RESULT-01/03/04, D-07/D-08). Consumes `useConnections`
 * (the ranked ±12h window). On wide screens the list (left) and detail (right) both render; on
 * narrow, tapping a card opens a full-screen DetailPanel with a Back→Results control. On a fresh
 * search the trip departing earliest at/after the requested time is auto-selected so the detail is
 * never empty (D-08) — derived via a render-phase state sync (NOT a setState-in-effect). Renders
 * exactly one of five mutually-exclusive states via a single `status` discriminant (D-01):
 * idle → nothing, loading → animate-pulse skeleton (D-02), error → friendly copy + a real Retry
 * button that refetch()es and disables while in-flight (D-03/D-04), empty → distinct
 * no-connections block, ready → master-detail.
 */
export function ResultsRegion({ params, onLoadingChange }: ResultsRegionProps) {
  const { best, all, isPending, isError, error, refetch, isFetching } =
    useConnections(params)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [syncedKey, setSyncedKey] = useState<string | null>(null)
  const prevParamsRef = useRef<ConnectionParams | null>(params)
  const wantFocusRef = useRef(false)

  // Surface the initial-load state to the SearchBar so its button can show a spinner (#8).
  const loading = Boolean(params) && isPending
  useEffect(() => {
    onLoadingChange?.(loading)
  }, [loading, onLoadingChange])

  const requestedEpoch =
    params && params.date && params.time
      ? zurichWallClockToEpoch(params.date, params.time)
      : null

  // The trip to focus on a fresh search: the earliest one departing at/after the
  // requested time (D-04). Falls back to the first trip when none is later.
  const focusTrip =
    all.length > 0
      ? (requestedEpoch === null
          ? all[0]
          : (all.find(
              (t) => t.departureTimestamp !== null && t.departureTimestamp >= requestedEpoch,
            ) ?? all[0]))
      : null

  // Auto-select the focus trip whenever a new result set arrives (D-08), render-phase.
  const resultKey = focusTrip ? `${connectionCardId(focusTrip)}:${all.length}` : null
  if (resultKey !== syncedKey) {
    setSyncedKey(resultKey)
    setSelectedId(focusTrip ? connectionCardId(focusTrip) : null)
    setViewMode('list')
  }

  const status = deriveStatus(params, isPending, isError, all.length)

  // A new search (params identity changed to non-null) queues a focus move; once it
  // resolves to a ready master-detail, focus the auto-selected card so keyboard/SR
  // users land on the results (#9). Ref writes in effects are allowed (no cascade).
  useEffect(() => {
    if (prevParamsRef.current !== params) {
      prevParamsRef.current = params
      if (params) wantFocusRef.current = true
    }
    if (status === 'ready' && wantFocusRef.current && selectedId) {
      wantFocusRef.current = false
      requestAnimationFrame(() => document.getElementById(selectedId)?.focus())
    }
  }, [params, status, selectedId])

  if (status === 'idle') return null

  if (status === 'loading') return <ResultsListSkeleton />

  if (status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 py-6">
        <p className="text-[16px] text-slate-900">{connectionErrorCopy(error)}</p>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-busy={isFetching}
          className="rounded-lg border border-[#EB0000] px-4 py-2 text-[14px] font-semibold text-[#EB0000] hover:bg-[#EB0000] hover:text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
        >
          {isFetching ? 'Retrying…' : 'Try again'}
        </button>
      </div>
    )
  }

  if (status === 'empty') {
    return (
      <div className="flex flex-col items-center gap-1 py-8 text-center">
        <p className="text-[20px] font-semibold text-slate-900">No connections found</p>
        <p className="text-[16px] text-slate-500">
          Try a different time or nearby stations.
        </p>
      </div>
    )
  }

  const selectedTrip = all.find((t) => connectionCardId(t) === selectedId) ?? best

  function handleSelect(id: string) {
    setSelectedId(id)
    setViewMode('detail')
  }

  function handleBack() {
    setViewMode('list')
    if (selectedId) {
      requestAnimationFrame(() => document.getElementById(selectedId)?.focus())
    }
  }

  return (
    <div className="md:grid md:grid-cols-[minmax(0,40%)_1fr] md:gap-8">
      <div className={viewMode === 'detail' ? 'hidden md:block' : 'block'}>
        <ResultsList
          all={all}
          selectedId={selectedId}
          onSelect={handleSelect}
          requestedEpoch={requestedEpoch}
        />
      </div>

      <div className={viewMode === 'list' ? 'hidden md:block' : 'block'}>
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back to results"
          className="mb-4 flex items-center gap-1 text-[16px] text-[#EB0000] md:hidden"
        >
          ← Results
        </button>
        {selectedTrip && <DetailPanel trip={selectedTrip} />}
      </div>
    </div>
  )
}
