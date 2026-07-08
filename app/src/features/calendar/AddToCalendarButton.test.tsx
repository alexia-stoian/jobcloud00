import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Connection, Section } from '../../api/types.ts'
import type { RankedTrip, SectionBreakdown } from '../../lib/scoring/rank.ts'
import { AddToCalendarButton } from './AddToCalendarButton.tsx'

const DEP = Date.UTC(2026, 6, 7, 6, 0) / 1000
const ARR = DEP + 56 * 60

function checkpoint(name: string) {
  return {
    station: { id: name, name, coordinate: null, icon: null },
    departure: null,
    arrival: null,
    departureTimestamp: DEP,
    arrivalTimestamp: ARR,
    delay: null,
    platform: null,
  }
}

function section(): Section {
  return {
    journey: {
      name: 'IC 8',
      category: 'IC',
      categoryCode: null,
      number: '8',
      operator: 'SBB',
      to: 'Bern',
      passList: [],
    },
    walk: null,
    departure: checkpoint('Zürich HB'),
    arrival: checkpoint('Bern'),
  }
}

function connection(): Connection {
  return {
    from: checkpoint('Zürich HB'),
    to: checkpoint('Bern'),
    duration: '00d00:56:00',
    transfers: 0,
    products: ['IC'],
    sections: [section()],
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

function trip(): RankedTrip {
  return {
    connection: connection(),
    distinctTypes: 1,
    durationMinutes: 56,
    score: 66,
    transfers: 0,
    arrivalTimestamp: ARR,
    departureTimestamp: DEP,
    isBest: true,
    breakdown,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('AddToCalendarButton', () => {
  it('downloads a non-empty .ics file when clicked', async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:trip-calendar')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})

    render(<AddToCalendarButton trip={trip()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Add to calendar' }))

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const blob = createObjectURL.mock.calls[0]?.[0]
    expect(blob).toBeInstanceOf(Blob)
    await expect((blob as Blob).text()).resolves.toContain('BEGIN:VCALENDAR')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:trip-calendar')
  })
})
