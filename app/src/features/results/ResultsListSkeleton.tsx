/**
 * In-flight results placeholder (D-02, RESIL-01 success criterion 1). Mimics the
 * results-list shape with a few `animate-pulse` cards on a white Swiss/SBB surface
 * instead of a bare "Loading…" line. Pure presentational — renders no real data.
 * The `sr-only` "Loading connections…" label preserves the existing a11y contract
 * while `aria-busy` announces the working state to assistive tech.
 */
export function ResultsListSkeleton() {
  return (
    <div aria-live="polite" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Loading connections…</span>
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-lg border border-slate-200 bg-white p-4"
        >
          <div className="mb-3 h-4 w-1/3 rounded bg-slate-200" />
          <div className="mb-2 h-3 w-2/3 rounded bg-slate-100" />
          <div className="h-3 w-1/2 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  )
}
