import { useState } from 'react'
import type { ConnectionParams } from '../../api/connections.ts'
import { useConnections } from './useConnections.ts'
import { ResultsList } from './ResultsList.tsx'
import { DetailPanel } from './DetailPanel.tsx'
import { connectionCardId } from './resultsText.ts'
import { zurichWallClockToEpoch } from './fetchConnectionWindow.ts'

export interface ResultsRegionProps {
  params: ConnectionParams | null
}

type ViewMode = 'list' | 'detail'

/**
 * Master-detail results experience (RESULT-01/03/04, D-07/D-08). Consumes `useConnections`
 * (the ranked ±12h window). On wide screens the list (left) and detail (right) both render; on
 * narrow, tapping a card opens a full-screen DetailPanel with a Back→Results control. On a fresh
 * search the trip departing earliest at/after the requested time is auto-selected so the detail is
 * never empty (D-08) — derived via a render-phase state sync (NOT a setState-in-effect). Renders
 * the minimal loading/empty/failure floors (D-01); skeletons/retry are deferred to Phase 5.
 */
export function ResultsRegion({ params }: ResultsRegionProps) {
  const { best, all, isPending, isError } = useConnections(params)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [syncedKey, setSyncedKey] = useState<string | null>(null)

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

  if (params === null) return null

  if (isError) {
    return (
      <p className="text-[16px] text-[#B80000]">Couldn't load connections. Try again.</p>
    )
  }

  if (isPending) {
    return (
      <p aria-live="polite" className="text-[16px] text-slate-500">
        Loading connections…
      </p>
    )
  }

  if (all.length === 0) {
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
