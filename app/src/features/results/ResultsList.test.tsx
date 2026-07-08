import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { Connection } from '../../api/types.ts'
import { rankConnections, type RankedTrip } from '../../lib/scoring/rank.ts'
import { ResultsList } from './ResultsList.tsx'
import { connectionCardId } from './resultsText.ts'

const HOUR = 3600
const BASE = Date.UTC(2026, 6, 7, 6, 0) / 1000 // 08:00 Zurich

function checkpoint(depTs: number | null, arrTs: number | null) {
  return {
    station: { id: '1', name: 'S', coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp: depTs,
    arrivalTimestamp: arrTs,
    delay: null,
    platform: null,
  }
}

function makeConn(depEpoch: number, categories: string[]): Connection {
  const arrEpoch = depEpoch + 30 * 60
  return {
    from: checkpoint(depEpoch, null),
    to: checkpoint(null, arrEpoch),
    duration: '00d00:30:00',
    transfers: categories.length - 1,
    products: categories,
    sections: categories.map((category, i) => ({
      journey: {
        name: `${category}${depEpoch}-${i}`,
        category,
        categoryCode: null,
        number: '1',
        operator: 'SBB',
        to: 'B',
        passList: [],
      },
      walk: null,
      departure: checkpoint(depEpoch, null),
      arrival: checkpoint(null, arrEpoch),
    })),
  }
}

function rankedTrips(): RankedTrip[] {
  // 08:00 two-mode, 09:00 single-mode (best), 10:00 two-mode
  const conns = [
    makeConn(BASE, ['IC', 'B']),
    makeConn(BASE + HOUR, ['IC']),
    makeConn(BASE + 2 * HOUR, ['IC', 'B']),
  ]
  return rankConnections(conns).all
}

function Harness({
  all,
  requestedEpoch,
  initialSelected,
}: {
  all: RankedTrip[]
  requestedEpoch: number | null
  initialSelected: string
}) {
  const [selectedId, setSelectedId] = useState(initialSelected)
  return (
    <ResultsList
      all={all}
      selectedId={selectedId}
      onSelect={setSelectedId}
      requestedEpoch={requestedEpoch}
    />
  )
}

describe('ResultsList', () => {
  it('renders ConnectionCards in chronological order', () => {
    const all = rankedTrips()
    render(<Harness all={all} requestedEpoch={BASE} initialSelected={connectionCardId(all[0]!)} />)
    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(3)
    expect(options[0]).toHaveTextContent('08:00 → 08:30')
    expect(options[1]).toHaveTextContent('09:00 → 09:30')
    expect(options[2]).toHaveTextContent('10:00 → 10:30')
  })

  it('ArrowDown/ArrowUp/Home/End move the selected card', () => {
    const all = rankedTrips()
    render(<Harness all={all} requestedEpoch={BASE} initialSelected={connectionCardId(all[0]!)} />)
    const listbox = screen.getByRole('listbox')

    const selectedIndex = () =>
      screen.getAllByRole('option').findIndex((o) => o.getAttribute('aria-selected') === 'true')

    expect(selectedIndex()).toBe(0)
    fireEvent.keyDown(listbox, { key: 'ArrowDown' })
    expect(selectedIndex()).toBe(1)
    fireEvent.keyDown(listbox, { key: 'End' })
    expect(selectedIndex()).toBe(2)
    fireEvent.keyDown(listbox, { key: 'ArrowUp' })
    expect(selectedIndex()).toBe(1)
    fireEvent.keyDown(listbox, { key: 'Home' })
    expect(selectedIndex()).toBe(0)
  })

  it('auto-scrolls the container on a new result set (DOM-only layout effect)', () => {
    const all = rankedTrips()
    const { rerender } = render(
      <Harness all={all} requestedEpoch={BASE + HOUR} initialSelected={connectionCardId(all[1]!)} />,
    )
    const listbox = screen.getByRole('listbox')

    let scrollTopWrites = 0
    Object.defineProperty(listbox, 'scrollTop', {
      configurable: true,
      get: () => 0,
      set: () => {
        scrollTopWrites += 1
      },
    })

    // New dataset → scrollKey changes → layout effect re-runs and writes scrollTop.
    const next = rankConnections([
      makeConn(BASE + 3 * HOUR, ['IC']),
      makeConn(BASE + 4 * HOUR, ['IC', 'B']),
    ]).all
    rerender(
      <Harness all={next} requestedEpoch={BASE + 3 * HOUR} initialSelected={connectionCardId(next[0]!)} />,
    )

    expect(scrollTopWrites).toBeGreaterThan(0)
  })

  it('inserts a day divider between trips that cross midnight (Europe/Zurich)', () => {
    // 23:30 Zurich (21:30 UTC in July, CEST) and the next trip at 00:30 the next day.
    const lateNight = Date.UTC(2026, 6, 7, 21, 30) / 1000
    const nextDay = lateNight + HOUR // 22:30 UTC → 00:30 Zurich, 8 Jul
    const all = rankConnections([
      makeConn(lateNight, ['IC']),
      makeConn(nextDay, ['IC']),
    ]).all

    render(
      <Harness all={all} requestedEpoch={lateNight} initialSelected={connectionCardId(all[0]!)} />,
    )

    const divider = screen.getByRole('separator', { hidden: true })
    expect(divider).toHaveTextContent('7 Jul')
    expect(divider).toHaveTextContent('8 Jul')
  })

  it('moves focus to the newly selected card during keyboard nav (scroll-follow)', () => {
    const all = rankedTrips()
    render(<Harness all={all} requestedEpoch={BASE} initialSelected={connectionCardId(all[0]!)} />)
    const options = screen.getAllByRole('option')

    // Simulate the user already navigating within the list.
    options[0]!.focus()
    expect(document.activeElement).toBe(options[0])

    const listbox = screen.getByRole('listbox')
    fireEvent.keyDown(listbox, { key: 'ArrowDown' })

    // Focus follows the selection so the browser scrolls the card into view.
    expect(document.activeElement).toBe(screen.getAllByRole('option')[1])
  })

  it('renders no day divider when all trips are on the same day', () => {
    const all = rankedTrips()
    render(<Harness all={all} requestedEpoch={BASE} initialSelected={connectionCardId(all[0]!)} />)
    expect(screen.queryByRole('separator', { hidden: true })).not.toBeInTheDocument()
  })
})
