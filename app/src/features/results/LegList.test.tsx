import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Connection } from '../../api/types.ts'
import type { SectionBreakdown } from '../../lib/scoring/rank.ts'
import { LegList } from './LegList.tsx'

const DEP = Date.UTC(2026, 6, 7, 6, 0) / 1000 // 08:00 Zurich

function transitLeg(over: Partial<SectionBreakdown> = {}): SectionBreakdown {
  return {
    tag: 'TRAIN',
    category: 'IC 8',
    fromName: 'Zürich HB',
    toName: 'Bern',
    departureTimestamp: DEP,
    arrivalTimestamp: DEP + 56 * 60,
    departurePlatform: '7',
    arrivalPlatform: '3',
    durationMinutes: 56,
    ...over,
  }
}

function walkLeg(over: Partial<SectionBreakdown> = {}): SectionBreakdown {
  return {
    tag: 'WALK',
    category: null,
    fromName: 'Bern',
    toName: 'Bern Bahnhofplatz',
    departureTimestamp: DEP + 56 * 60,
    arrivalTimestamp: DEP + 61 * 60,
    departurePlatform: null,
    arrivalPlatform: null,
    durationMinutes: 5,
    ...over,
  }
}

function checkpoint(
  stationName: string,
  delay: number | null,
  platform: string | null,
  departureTimestamp: number | null,
  arrivalTimestamp: number | null,
): Connection['from'] {
  return {
    station: {
      id: null,
      name: stationName,
      coordinate: null,
      icon: null,
    },
    departure: null,
    arrival: null,
    departureTimestamp,
    arrivalTimestamp,
    delay,
    platform,
  }
}

function connectionWithDelays(): Connection {
  const firstDeparture = checkpoint('Zürich HB', 4, '7', DEP, null)
  const firstArrival = checkpoint('Bern', null, '3', null, DEP + 56 * 60)
  const secondDeparture = checkpoint('Bern', 0, '4', DEP + 60 * 60, null)
  const secondArrival = checkpoint('Lausanne', null, '2', null, DEP + 120 * 60)

  return {
    from: firstDeparture,
    to: secondArrival,
    duration: '00d02:00:00',
    transfers: 1,
    products: ['IC'],
    sections: [
      {
        journey: {
          name: 'IC 8',
          category: 'IC',
          categoryCode: 1,
          number: '8',
          operator: null,
          to: null,
          passList: [],
        },
        walk: null,
        departure: firstDeparture,
        arrival: firstArrival,
      },
      {
        journey: {
          name: 'IC 1',
          category: 'IC',
          categoryCode: 1,
          number: '1',
          operator: null,
          to: null,
          passList: [],
        },
        walk: null,
        departure: secondDeparture,
        arrival: secondArrival,
      },
    ],
  }
}

describe('LegList', () => {
  it('renders transit legs with line tag, stations, and per-leg duration', () => {
    render(<LegList breakdown={[transitLeg()]} />)
    expect(screen.getByText('IC 8')).toBeInTheDocument()
    expect(screen.getByText('Zürich HB')).toBeInTheDocument()
    expect(screen.getByText('Bern')).toBeInTheDocument()
    expect(screen.getByText('56min')).toBeInTheDocument()
  })

  it('renders a walk leg as "Walk {n} min"', () => {
    render(<LegList breakdown={[walkLeg()]} />)
    expect(screen.getByText('Walk 5 min')).toBeInTheDocument()
    expect(screen.queryByText('IC 8')).not.toBeInTheDocument()
  })

  it('shows the platform chip when platform is present and omits it when null', () => {
    const { rerender } = render(<LegList breakdown={[transitLeg()]} />)
    expect(screen.getByText('Pl. 7')).toBeInTheDocument()
    expect(screen.getByText('Pl. 3')).toBeInTheDocument()

    rerender(
      <LegList breakdown={[transitLeg({ departurePlatform: null, arrivalPlatform: null })]} />,
    )
    expect(screen.queryByText(/Pl\./)).not.toBeInTheDocument()
  })

  it('shows realtime delay badges from matching connection sections', () => {
    render(
      <LegList
        breakdown={[transitLeg(), transitLeg({ category: 'IC 1', fromName: 'Bern', toName: 'Lausanne' })]}
        connection={connectionWithDelays()}
      />,
    )

    expect(screen.getByText('+4′')).toBeInTheDocument()
    expect(screen.queryByText('+0′')).not.toBeInTheDocument()
  })

  it('falls back to "Walk" when the walk duration is unavailable', () => {
    render(<LegList breakdown={[walkLeg({ durationMinutes: Number.NaN })]} />)
    expect(screen.getByText('Walk')).toBeInTheDocument()
  })
})
