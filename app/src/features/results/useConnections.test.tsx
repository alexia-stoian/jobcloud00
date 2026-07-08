import { render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../test/setup.ts'
import type { Connection } from '../../api/types.ts'
import type { ConnectionParams } from '../../api/connections.ts'
import { useConnections, type UseConnectionsResult } from './useConnections.ts'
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

function makeConn(depEpoch: number, category: string): Connection {
  const arrEpoch = depEpoch + 30 * 60
  return {
    from: checkpoint(depEpoch, null),
    to: checkpoint(null, arrEpoch),
    duration: '00d00:30:00',
    transfers: 0,
    products: [category],
    sections: [
      {
        journey: {
          name: `${category}${depEpoch}`,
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
      },
    ],
  }
}

function windowHandler() {
  // anchor-1h (single train), anchor (train+bus, 2 modes), anchor+1h (single train)
  const universe: Connection[] = [
    makeConn(ANCHOR_EPOCH - HOUR, 'IC'),
    {
      ...makeConn(ANCHOR_EPOCH, 'IC'),
      sections: [
        makeConn(ANCHOR_EPOCH, 'IC').sections[0]!,
        makeConn(ANCHOR_EPOCH + 10 * 60, 'B').sections[0]!,
      ],
    },
    makeConn(ANCHOR_EPOCH + HOUR, 'IC'),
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

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, staleTime: 60_000 } },
  })
}

function Probe({
  params,
  onResult,
}: {
  params: ConnectionParams | null
  onResult: (r: UseConnectionsResult) => void
}) {
  onResult(useConnections(params))
  return null
}

const PARAMS: ConnectionParams = {
  from: 'A',
  to: 'B',
  date: ANCHOR_DATE,
  time: ANCHOR_TIME,
  isArrivalTime: 0,
}

describe('useConnections', () => {
  it('resolves to { best, all } ranked over the whole window with exactly one best', async () => {
    server.use(windowHandler())
    const client = makeClient()
    let latest: UseConnectionsResult | undefined

    render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onResult={(r) => (latest = r)} />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(latest?.all.length).toBe(3))

    // all is chronological by departure
    const deps = latest!.all.map((t) => t.departureTimestamp)
    expect(deps).toEqual([...deps].sort((a, b) => (a ?? 0) - (b ?? 0)))

    // exactly one best flagged, and it is the single-mode (simplest) trip
    expect(latest!.all.filter((t) => t.isBest)).toHaveLength(1)
    expect(latest!.best?.distinctTypes).toBe(1)
  })

  it('is pending before data and not errored on success', async () => {
    server.use(windowHandler())
    const client = makeClient()
    let latest: UseConnectionsResult | undefined

    render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onResult={(r) => (latest = r)} />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(latest?.isPending).toBe(false))
    expect(latest?.isError).toBe(false)
  })

  it('surfaces error, isFetching, and refetch alongside the ranked shape', async () => {
    server.use(windowHandler())
    const client = makeClient()
    let latest: UseConnectionsResult | undefined

    render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onResult={(r) => (latest = r)} />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(latest?.isPending).toBe(false))
    expect(latest).toHaveProperty('error')
    expect(typeof latest?.isFetching).toBe('boolean')
    expect(typeof latest?.refetch).toBe('function')
  })

  it('does not auto-retry a 429 quota failure (quota-safe, D-05)', async () => {
    let calls = 0
    server.use(
      http.get(CONNECTIONS_URL, () => {
        calls += 1
        return new HttpResponse(null, { status: 429 })
      }),
    )
    // retryDelay:0 keeps any bounded auto-retry instant; the hook's own predicate is
    // the sole retry authority, so no default retry:false is needed here.
    const client = new QueryClient({
      defaultOptions: { queries: { retryDelay: 0 } },
    })
    let latest: UseConnectionsResult | undefined

    render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onResult={(r) => (latest = r)} />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(latest?.isError).toBe(true))
    // 4xx must not fan out a second window fetch → exactly one inner call attempt.
    expect(calls).toBe(1)
  })

  it('auto-retries a network/5xx failure at most once (D-05)', async () => {
    let calls = 0
    server.use(
      http.get(CONNECTIONS_URL, () => {
        calls += 1
        return new HttpResponse(null, { status: 500 })
      }),
    )
    const client = new QueryClient({
      defaultOptions: { queries: { retryDelay: 0 } },
    })
    let latest: UseConnectionsResult | undefined

    render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onResult={(r) => (latest = r)} />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(latest?.isError).toBe(true))
    // One initial attempt + exactly one bounded retry = two inner call attempts,
    // never the unbounded default of four.
    expect(calls).toBe(2)
  })

  it('refetch() re-runs the query and recovers to ranked results on success', async () => {
    server.use(
      http.get(CONNECTIONS_URL, () => new HttpResponse(null, { status: 500 })),
    )
    const client = makeClient()
    let latest: UseConnectionsResult | undefined

    render(
      <QueryClientProvider client={client}>
        <Probe params={PARAMS} onResult={(r) => (latest = r)} />
      </QueryClientProvider>,
    )

    await waitFor(() => expect(latest?.isError).toBe(true))
    expect(latest?.all).toHaveLength(0)

    server.use(windowHandler())
    latest!.refetch()

    await waitFor(() => expect(latest!.all.length).toBeGreaterThan(0))
    expect(latest?.isError).toBe(false)
    expect(latest?.best).not.toBeNull()
  })
})
