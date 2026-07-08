import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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

  it('shows the Gleis chip when platform is present and omits it when null', () => {
    const { rerender } = render(<LegList breakdown={[transitLeg()]} />)
    expect(screen.getByText('Gl. 7')).toBeInTheDocument()
    expect(screen.getByText('Gl. 3')).toBeInTheDocument()

    rerender(
      <LegList breakdown={[transitLeg({ departurePlatform: null, arrivalPlatform: null })]} />,
    )
    expect(screen.queryByText(/Gl\./)).not.toBeInTheDocument()
  })

  it('falls back to "Walk" when the walk duration is unavailable', () => {
    render(<LegList breakdown={[walkLeg({ durationMinutes: Number.NaN })]} />)
    expect(screen.getByText('Walk')).toBeInTheDocument()
  })
})
