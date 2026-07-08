import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import type { RankedTrip } from '../../lib/scoring/rank.ts'
import { ConnectionCard } from './ConnectionCard.tsx'
import { connectionCardId } from './resultsText.ts'

export interface ResultsListProps {
  all: RankedTrip[]
  selectedId: string | null
  onSelect: (id: string) => void
  /** Requested epoch (seconds) — the list auto-scrolls this to the top (D-04). */
  requestedEpoch: number | null
}

/**
 * Chronological single-select listbox of ConnectionCards (RESULT-01). The best trip's
 * "Simplest" badge renders in place — `all` is NOT reordered (D-05). Roving tabindex +
 * ArrowUp/Down/Home/End keyboard navigation. On each new result set the list auto-scrolls
 * so the first trip departing at/after the requested time sits at the top — a DOM-only
 * layout effect that writes the container's scrollTop (never scrollIntoView), keyed on the
 * result set so selection changes don't re-trigger it (D-04, RESEARCH §Auto-scroll).
 */
export function ResultsList({
  all,
  selectedId,
  onSelect,
  requestedEpoch,
}: ResultsListProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  const boundaryIndex =
    requestedEpoch === null
      ? 0
      : Math.max(
          0,
          all.findIndex(
            (t) => t.departureTimestamp !== null && t.departureTimestamp >= requestedEpoch,
          ),
        )
  const boundaryId = all.length > 0 ? connectionCardId(all[boundaryIndex]!) : null
  const scrollKey =
    all.length > 0 ? `${connectionCardId(all[0]!)}:${all.length}:${boundaryId}` : ''

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container || !boundaryId) return
    const target = container.querySelector<HTMLElement>(`#${CSS.escape(boundaryId)}`)
    if (!target) return
    container.scrollTop = target.offsetTop - container.offsetTop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollKey])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (all.length === 0) return
    const currentIndex = all.findIndex((t) => connectionCardId(t) === selectedId)
    let nextIndex = currentIndex < 0 ? 0 : currentIndex
    switch (event.key) {
      case 'ArrowDown':
        nextIndex = Math.min(all.length - 1, nextIndex + 1)
        break
      case 'ArrowUp':
        nextIndex = Math.max(0, nextIndex - 1)
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = all.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    const next = all[nextIndex]
    if (next) onSelect(connectionCardId(next))
  }

  return (
    <div
      ref={containerRef}
      role="listbox"
      aria-label="Connections"
      aria-activedescendant={selectedId ?? undefined}
      onKeyDown={handleKeyDown}
      className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto pr-1"
    >
      {all.map((trip) => {
        const id = connectionCardId(trip)
        return (
          <ConnectionCard
            key={id}
            trip={trip}
            id={id}
            selected={id === selectedId}
            onSelect={() => onSelect(id)}
          />
        )
      })}
    </div>
  )
}
