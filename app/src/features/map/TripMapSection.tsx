import { lazy, Suspense, useState } from 'react'
import type { Connection } from '../../api/types.ts'

// Leaflet + react-leaflet + leaflet CSS live inside TripMap.tsx; lazy-load it (D-09) so Rollup
// emits a separate on-demand chunk fetched only when the map is opened. This stays the single
// import site for TripMap, so the deletable-feature pattern is preserved.
const TripMap = lazy(() => import('./TripMap.tsx').then((m) => ({ default: m.TripMap })))

export interface TripMapSectionProps {
  connection: Connection
}

/**
 * Collapsible "Show on map" affordance rendered beneath the trip details (RESULT-MAP). Starts
 * collapsed; pressing the button reveals the {@link TripMap} for the current trip. Fully
 * self-contained so the entire Phase 6 map feature can be removed by deleting `features/map/`
 * and this component's single mount point in DetailPanel.
 */
export function TripMapSection({ connection }: TripMapSectionProps) {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#EB0000] px-4 py-2 text-[14px] font-semibold text-[#EB0000] outline-none hover:bg-[#EB0000] hover:text-white focus-visible:ring-2 focus-visible:ring-[#EB0000] focus-visible:ring-offset-2"
      >
        {open ? 'Hide map' : 'Show on map'}
      </button>
      {open && (
        <Suspense fallback={<div className="h-[360px] animate-pulse rounded-lg bg-slate-100" />}>
          <TripMap connection={connection} />
        </Suspense>
      )}
    </div>
  )
}
