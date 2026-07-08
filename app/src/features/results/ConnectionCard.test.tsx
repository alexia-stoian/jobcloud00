import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Connection, Section } from '../../api/types.ts'
import type { RankedTrip } from '../../lib/scoring/rank.ts'
import { ConnectionCard } from './ConnectionCard.tsx'

const DEP = Date.UTC(2026, 6, 7, 6, 15) / 1000 // 08:15 Zurich (CEST)
const ARR = Date.UTC(2026, 6, 7, 7, 30) / 1000 // 09:30 Zurich

function checkpoint() {
  return {
    station: { id: '1', name: 'S', coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp: DEP,
    arrivalTimestamp: ARR,
    delay: null,
    platform: null,
  }
}

function seg(category: string): Section {
  return {
    journey: {
      name: category,
      category,
      categoryCode: null,
      number: '1',
      operator: 'SBB',
      to: 'B',
      passList: [],
    },
    walk: null,
    departure: checkpoint(),
    arrival: checkpoint(),
  }
}

function conn(): Connection {
  return {
    from: checkpoint(),
    to: checkpoint(),
    duration: '00d01:15:00',
    transfers: 0,
    products: [],
    sections: [seg('IC')],
  }
}

function trip(overrides: Partial<RankedTrip> = {}): RankedTrip {
  return {
    connection: conn(),
    distinctTypes: 1,
    durationMinutes: 75,
    score: 999999,
    transfers: 0,
    arrivalTimestamp: ARR,
    departureTimestamp: DEP,
    isBest: true,
    breakdown: [],
    ...overrides,
  }
}

describe('ConnectionCard', () => {
  it('renders times, duration, and changes', () => {
    render(<ConnectionCard trip={trip()} id="c1" selected={false} onSelect={() => {}} />)
    expect(screen.getByText('08:15 → 09:30')).toBeInTheDocument()
    expect(screen.getByText('1h 15min')).toBeInTheDocument()
    expect(screen.getByText('0 changes')).toBeInTheDocument()
  })

  it('shows the Simplest badge + mode count only when the trip is best', () => {
    const { rerender } = render(
      <ConnectionCard trip={trip({ isBest: true })} id="c1" selected={false} onSelect={() => {}} />,
    )
    expect(screen.getByText('Simplest')).toBeInTheDocument()
    expect(screen.getByText('1 mode')).toBeInTheDocument()

    rerender(
      <ConnectionCard trip={trip({ isBest: false })} id="c1" selected={false} onSelect={() => {}} />,
    )
    expect(screen.queryByText('Simplest')).not.toBeInTheDocument()
  })

  it('never renders the internal score (D-06)', () => {
    render(<ConnectionCard trip={trip({ score: 999999 })} id="c1" selected={false} onSelect={() => {}} />)
    expect(screen.queryByText(/999999/)).not.toBeInTheDocument()
  })

  it('reflects selection via aria-selected', () => {
    render(<ConnectionCard trip={trip()} id="c1" selected onSelect={() => {}} />)
    expect(screen.getByRole('option')).toHaveAttribute('aria-selected', 'true')
  })

  it('fires onSelect on click', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<ConnectionCard trip={trip()} id="c1" selected={false} onSelect={onSelect} />)
    await user.click(screen.getByRole('option'))
    expect(onSelect).toHaveBeenCalledOnce()
  })
})
