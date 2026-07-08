import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import type { Connection, Section } from '../../api/types.ts'
import type { RankedTrip, SectionBreakdown } from '../../lib/scoring/rank.ts'
import { DetailPanel } from './DetailPanel.tsx'

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

const DEP = Date.UTC(2026, 6, 7, 6, 0) / 1000 // 08:00 Zurich
const ARR = DEP + 56 * 60 // 08:56 Zurich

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

const breakdown: SectionBreakdown[] = [
  {
    tag: 'TRAIN',
    category: 'IC 8',
    fromName: 'Zürich HB',
    toName: 'Bern',
    departureTimestamp: DEP,
    arrivalTimestamp: ARR,
    departurePlatform: '7',
    arrivalPlatform: '3',
    durationMinutes: 56,
  },
]

function conn(): Connection {
  return {
    from: checkpoint(),
    to: checkpoint(),
    duration: '00d00:56:00',
    transfers: 0,
    products: ['IC'],
    sections: [seg('IC')],
  }
}

function trip(over: Partial<RankedTrip> = {}): RankedTrip {
  return {
    connection: conn(),
    distinctTypes: 1,
    durationMinutes: 56,
    score: 66,
    transfers: 0,
    arrivalTimestamp: ARR,
    departureTimestamp: DEP,
    isBest: true,
    breakdown,
    ...over,
  }
}

describe('DetailPanel', () => {
  it('renders the header with times, duration, changes, and mode group', () => {
    renderWithClient(<DetailPanel trip={trip()} />)
    expect(screen.getByRole('heading', { name: '08:00 → 08:56' })).toBeInTheDocument()
    expect(screen.getAllByText('56min').length).toBeGreaterThan(0)
    expect(screen.getByText('0 changes')).toBeInTheDocument()
    expect(screen.getByRole('group')).toBeInTheDocument()
  })

  it('renders the Details header and the leg entries', () => {
    renderWithClient(<DetailPanel trip={trip()} />)
    expect(screen.getByRole('heading', { name: 'Details' })).toBeInTheDocument()
    expect(screen.getByText('IC 8')).toBeInTheDocument()
    expect(screen.getByText('Zürich HB')).toBeInTheDocument()
  })

  it('is a labelled region named by the trip time range', () => {
    renderWithClient(<DetailPanel trip={trip()} />)
    expect(screen.getByRole('region', { name: '08:00 → 08:56' })).toBeInTheDocument()
  })
})
