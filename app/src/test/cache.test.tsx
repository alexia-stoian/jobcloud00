import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { server } from './setup.ts'

const TEST_URL = 'http://localhost/__test__/ping'

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

async function fetchPing(): Promise<{ ok: boolean }> {
  const res = await fetch(TEST_URL)
  return (await res.json()) as { ok: boolean }
}

describe('TanStack Query caching foundation (RESIL-02)', () => {
  it('serves the second identical read from cache — handler called once', async () => {
    const handler = vi.fn(() => HttpResponse.json({ ok: true }))
    server.use(http.get(TEST_URL, handler))

    const Wrapper = makeWrapper()

    const first = renderHook(
      () => useQuery({ queryKey: ['ping'], queryFn: fetchPing }),
      { wrapper: Wrapper },
    )
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true))

    const second = renderHook(
      () => useQuery({ queryKey: ['ping'], queryFn: fetchPing }),
      { wrapper: Wrapper },
    )
    await waitFor(() => expect(second.result.current.isSuccess).toBe(true))

    expect(first.result.current.data).toEqual({ ok: true })
    expect(second.result.current.data).toEqual({ ok: true })
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('control: distinct queryKeys each hit the network — handler called twice', async () => {
    const handler = vi.fn(() => HttpResponse.json({ ok: true }))
    server.use(http.get(TEST_URL, handler))

    const Wrapper = makeWrapper()

    const a = renderHook(
      () => useQuery({ queryKey: ['ping', 'a'], queryFn: fetchPing }),
      { wrapper: Wrapper },
    )
    await waitFor(() => expect(a.result.current.isSuccess).toBe(true))

    const b = renderHook(
      () => useQuery({ queryKey: ['ping', 'b'], queryFn: fetchPing }),
      { wrapper: Wrapper },
    )
    await waitFor(() => expect(b.result.current.isSuccess).toBe(true))

    expect(handler).toHaveBeenCalledTimes(2)
  })
})
