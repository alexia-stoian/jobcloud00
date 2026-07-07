import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { server } from '../../test/setup.ts'
import locationsZuer from '../../test/fixtures/locations-zuer.json' with { type: 'json' }
import { useStationAutocomplete } from './useStationAutocomplete.ts'

const LOCATIONS_URL = 'https://transport.opendata.ch/v1/locations'

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children)
  }
}

/** Registers a counting locations handler; returns the call spy. */
function registerLocations() {
  const spy = vi.fn()
  server.use(
    http.get(LOCATIONS_URL, () => {
      spy()
      return HttpResponse.json(locationsZuer)
    }),
  )
  return spy
}

describe('useStationAutocomplete', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns "min-chars" and never calls the API for queries under 2 chars', () => {
    const spy = registerLocations()
    const { result } = renderHook(() => useStationAutocomplete('z'), {
      wrapper: makeWrapper(),
    })

    expect(result.current.status).toBe('min-chars')
    act(() => vi.advanceTimersByTime(1000))
    expect(result.current.status).toBe('min-chars')
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not fire the request before 300ms and fires it after', async () => {
    const spy = registerLocations()
    renderHook(() => useStationAutocomplete('Zür'), { wrapper: makeWrapper() })

    act(() => vi.advanceTimersByTime(299))
    expect(spy).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    vi.useRealTimers()
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1))
  })

  it('reaches "success" with the returned stations on a successful response', async () => {
    registerLocations()
    const { result } = renderHook(() => useStationAutocomplete('Zür'), {
      wrapper: makeWrapper(),
    })

    act(() => vi.advanceTimersByTime(300))
    vi.useRealTimers()
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.suggestions.length).toBeGreaterThan(0)
    expect(result.current.suggestions[0]?.name).toBe('Zürich HB')
  })

  it('reaches "empty" when the response has no stations', async () => {
    server.use(http.get(LOCATIONS_URL, () => HttpResponse.json({ stations: [] })))
    const { result } = renderHook(() => useStationAutocomplete('Zür'), {
      wrapper: makeWrapper(),
    })

    act(() => vi.advanceTimersByTime(300))
    vi.useRealTimers()
    await waitFor(() => expect(result.current.status).toBe('empty'))
    expect(result.current.suggestions).toEqual([])
  })

  it('reaches "error" when the underlying call rejects', async () => {
    server.use(
      http.get(LOCATIONS_URL, () => new HttpResponse(null, { status: 500 })),
    )
    const { result } = renderHook(() => useStationAutocomplete('Zür'), {
      wrapper: makeWrapper(),
    })

    act(() => vi.advanceTimersByTime(300))
    vi.useRealTimers()
    await waitFor(() => expect(result.current.status).toBe('error'))
  })
})
