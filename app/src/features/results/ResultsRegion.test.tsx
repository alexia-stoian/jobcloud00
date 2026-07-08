import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { server } from '../../test/setup.ts'
import type { Connection } from '../../api/types.ts'
import type { ConnectionParams } from '../../api/connections.ts'
import { ResultsRegion } from './ResultsRegion.tsx'
import { zurichWallClockToEpoch } from './fetchConnectionWindow.ts'

const CONNECTIONS_URL = 'https://transport.opendata.ch/v1/connections'
const HOUR = 3600
const ANCHOR_DATE = '2026-07-07'
const ANCHOR_TIME = '10:00'
const ANCHOR_EPOCH = zurichWallClockToEpoch(ANCHOR_DATE, ANCHOR_TIME)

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

function windowHandler() {
  // 09:00 two-mode, 10:00 single-mode (best), 11:00 two-mode
  const universe = [
    makeConn(ANCHOR_EPOCH - HOUR, ['IC', 'B']),
    makeConn(ANCHOR_EPOCH, ['IC']),
    makeConn(ANCHOR_EPOCH + HOUR, ['IC', 'B']),
  ]
  return http.get(CONNECTIONS_URL, ({ request }) => {
    const url = new URL(request.url)
    const cursor = zurichWallClockToEpoch(
      url.searchParams.get('date') ?? '',
      url.searchParams.get('time') ?? '',
    )
    const isArrival = url.searchParams.get('isArrivalTime') === '1'
    const matches = isArrival
      ? universe.filter((c) => c.from.departureTimestamp! <= cursor)
      : universe.filter((c) => c.from.departureTimestamp! >= cursor)
    return HttpResponse.json({ connections: matches })
  })
}

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

const PARAMS: ConnectionParams = {
  from: 'A',
  to: 'B',
  date: ANCHOR_DATE,
  time: ANCHOR_TIME,
  isArrivalTime: 0,
}

describe('ResultsRegion', () => {
  it('auto-selects the trip departing earliest at/after the requested time (D-08)', async () => {
    server.use(windowHandler())
    render(<ResultsRegion params={PARAMS} />, { wrapper: makeWrapper() })

    expect(
      await screen.findByRole('listbox', { name: 'Connections' }),
    ).toBeInTheDocument()
    // Requested time is 10:00 → the 10:00 trip is the earliest at/after it, so its detail shows.
    expect(screen.getByRole('region', { name: '10:00 → 10:30' })).toBeInTheDocument()
  })

  it('swaps the detail when another card is selected', async () => {
    server.use(windowHandler())
    const user = userEvent.setup()
    render(<ResultsRegion params={PARAMS} />, { wrapper: makeWrapper() })

    await screen.findByRole('listbox', { name: 'Connections' })
    // Select the 09:00 card (first option).
    const options = screen.getAllByRole('option')
    await user.click(options[0]!)

    expect(
      await screen.findByRole('region', { name: '09:00 → 09:30' }),
    ).toBeInTheDocument()
  })

  it('shows the loading skeleton before data resolves', () => {
    server.use(windowHandler())
    const { container } = render(<ResultsRegion params={PARAMS} />, {
      wrapper: makeWrapper(),
    })
    // sr-only label survives inside the skeleton, and the animate-pulse cards
    // prove it is the skeleton, not the old bare text line (D-02).
    expect(screen.getByText('Loading connections…')).toBeInTheDocument()
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })

  it('shows the empty floor when no connections are found', async () => {
    server.use(http.get(CONNECTIONS_URL, () => HttpResponse.json({ connections: [] })))
    render(<ResultsRegion params={PARAMS} />, { wrapper: makeWrapper() })
    expect(await screen.findByText('No connections found')).toBeInTheDocument()
  })

  it('shows friendly copy and a working Retry button on a load error', async () => {
    server.use(
      http.get(CONNECTIONS_URL, () => new HttpResponse(null, { status: 500 })),
    )
    render(<ResultsRegion params={PARAMS} />, { wrapper: makeWrapper() })
    expect(
      await screen.findByText("Couldn't load connections. Please try again."),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: /try again/i }),
    ).toBeInTheDocument()
  })

  it('retries on click and recovers to the results listbox on success', async () => {
    server.use(
      http.get(CONNECTIONS_URL, () => new HttpResponse(null, { status: 500 })),
    )
    const user = userEvent.setup()
    render(<ResultsRegion params={PARAMS} />, { wrapper: makeWrapper() })

    const retry = await screen.findByRole('button', { name: /try again/i })
    // Swap to a success handler, then click Retry.
    server.use(windowHandler())
    await user.click(retry)

    expect(
      await screen.findByRole('listbox', { name: 'Connections' }),
    ).toBeInTheDocument()
  })

  it('shows the "too many requests" copy on a 429 without leaking a status code', async () => {
    server.use(
      http.get(CONNECTIONS_URL, () => new HttpResponse(null, { status: 429 })),
    )
    render(<ResultsRegion params={PARAMS} />, { wrapper: makeWrapper() })

    const message = await screen.findByText(/too many requests/i)
    expect(message).toBeInTheDocument()
    // No raw status code leaks into the visible error region (D-04 no-leak).
    expect(message.textContent ?? '').not.toMatch(/\d/)
    expect(screen.queryByText(/429/)).not.toBeInTheDocument()
    expect(screen.queryByText(/500/)).not.toBeInTheDocument()
  })

  it('renders nothing when params is null', () => {
    const { container } = render(<ResultsRegion params={null} />, {
      wrapper: makeWrapper(),
    })
    expect(container).toBeEmptyDOMElement()
  })
})
