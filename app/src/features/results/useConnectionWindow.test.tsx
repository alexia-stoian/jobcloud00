import { render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { server } from '../../test/setup.ts'
import type { Connection } from '../../api/types.ts'
import type { ConnectionParams } from '../../api/connections.ts'
import { useConnectionWindow } from './useConnectionWindow.ts'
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

function makeConn(depEpoch: number, line: string): Connection {
  const arrEpoch = depEpoch + 30 * 60
  return {
    from: checkpoint(depEpoch, null),
    to: checkpoint(null, arrEpoch),
    duration: '00d00:30:00',
    transfers: 0,
    products: ['IC'],
    sections: [
      {
        journey: {
          name: line,
          category: 'IC',
          categoryCode: null,
          number: '1',
          operator: 'SBB',
          to: 'B',
          passList: [],
        },
        walk: null,
        departure: checkpoint(depEpoch, null),
        arrival: checkpoint(null, arrEpoch),
      },
    ],
  }
}

/** Tiny hourly universe (anchor-1h..anchor+1h) so the stitcher terminates fast. */
function windowHandler() {
  const universe = [-1, 0, 1].map((h) =>
    makeConn(ANCHOR_EPOCH + h * HOUR, `L${h}`),
  )
  return vi.fn(({ request }: { request: Request }) => {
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

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  })
}

function Probe({
  params,
  onData,
}: {
  params: ConnectionParams | null
  onData: (data: Connection[] | undefined) => void
}) {
  const { data } = useConnectionWindow(params)
  onData(data)
  return null
}

const PARAMS: ConnectionParams = {
  from: 'A',
  to: 'B',
  date: ANCHOR_DATE,
  time: ANCHOR_TIME,
  isArrivalTime: 0,
}

describe('useConnectionWindow', () => {
  it('is disabled and does not fetch when params is null', async () => {
    const handler = windowHandler()
    server.use(http.get(CONNECTIONS_URL, handler))
    const client = makeClient()

    render(
      <QueryClientProvider client={client}>
        <Probe params={null} onData={() => {}} />
      </QueryClientProvider>,
    )

    await new Promise((r) => setTimeout(r, 50))
    expect(handler).not.toHaveBeenCalled()
  })

  it('resolves to the stitched window for given params', async () => {
    const handler = windowHandler()
    server.use(http.get(CONNECTIONS_URL, handler))
    const client = makeClient()
    let latest: Connection[] | undefined

    render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onData={(d) => (latest = d)} />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(latest).toBeDefined())
    expect(latest).toHaveLength(3)
  })

  it('serves an identical re-submit from cache with no additional API calls', async () => {
    const handler = windowHandler()
    server.use(http.get(CONNECTIONS_URL, handler))
    const client = makeClient()
    let latest: Connection[] | undefined

    const first = render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onData={(d) => (latest = d)} />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(latest).toBeDefined())
    const callsAfterFirst = handler.mock.calls.length
    first.unmount()

    // Same params, same client → served from cache, no new network calls.
    render(
      <QueryClientProvider client={client}>
        <Probe params={{ ...PARAMS }} onData={(d) => (latest = d)} />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(latest).toHaveLength(3))
    expect(handler.mock.calls.length).toBe(callsAfterFirst)
  })
})
