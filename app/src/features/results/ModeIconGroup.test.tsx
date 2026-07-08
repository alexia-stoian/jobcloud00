import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Connection, Section } from '../../api/types.ts'
import { ModeIconGroup } from './ModeIconGroup.tsx'

function checkpoint() {
  return {
    station: { id: '1', name: 'S', coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp: 1000,
    arrivalTimestamp: 2000,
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

function walkSeg(): Section {
  return {
    journey: null,
    walk: { duration: 300 },
    departure: checkpoint(),
    arrival: checkpoint(),
  }
}

function conn(sections: Section[]): Connection {
  return {
    from: checkpoint(),
    to: checkpoint(),
    duration: '00d01:00:00',
    transfers: 0,
    products: [],
    sections,
  }
}

describe('ModeIconGroup', () => {
  it('renders distinct counted modes in first-seen order', () => {
    // TRAIN, BUS, then TRAIN again → distinct [TRAIN, BUS]
    const c = conn([seg('IC'), seg('B'), seg('IR')])
    render(<ModeIconGroup connection={c} transfers={2} />)
    const group = screen.getByRole('group')
    expect(group).toHaveAttribute('aria-label', '2 changes, Train, Bus')
  })

  it('does not count walk as a mode', () => {
    const c = conn([walkSeg(), seg('IC')])
    render(<ModeIconGroup connection={c} transfers={0} />)
    const group = screen.getByRole('group')
    expect(group).toHaveAttribute('aria-label', '0 changes, Train')
  })

  it('collapses overflow past the visible cap into a muted +N', () => {
    // Five distinct modes → 4 visible + "+1"
    const c = conn([seg('IC'), seg('B'), seg('T'), seg('BAT'), seg('FUN'), seg('unknown')])
    render(<ModeIconGroup connection={c} transfers={5} />)
    expect(screen.getByText('+2')).toBeInTheDocument()
  })
})
