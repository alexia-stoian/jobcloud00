import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { server } from '../../test/setup.ts'
import type { Checkpoint, Connection, Section } from '../../api/types.ts'
import { TripWeatherSection } from './TripWeatherSection.tsx'
import * as weatherHook from './useTripWeather.ts'

const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast'

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

function checkpoint(
  name: string,
  lat: number | null,
  lng: number | null,
  ts: number | null = null,
): Checkpoint {
  return {
    station: {
      id: '1',
      name,
      coordinate: lat === null && lng === null ? null : { type: 'WGS84', x: lat, y: lng },
      icon: null,
    },
    departure: null,
    arrival: null,
    departureTimestamp: ts,
    arrivalTimestamp: ts,
    delay: null,
    platform: null,
  }
}

function section(dep: Checkpoint, arr: Checkpoint): Section {
  return {
    journey: {
      name: 'IC1',
      category: 'IC',
      categoryCode: null,
      number: '1',
      operator: 'SBB',
      to: 'B',
      passList: [],
    },
    walk: null,
    departure: dep,
    arrival: arr,
  }
}

// 2026-07-08 14:00 / 15:00 Europe/Zurich (CEST, UTC+2).
const T_14 = Math.floor(globalThis.Date.UTC(2026, 6, 8, 12, 0, 0) / 1000)
const T_15 = T_14 + 3600
const HOURS = ['2026-07-08T13:00', '2026-07-08T14:00', '2026-07-08T15:00']

// Bern → Zürich HB: waypoints = [Bern (section departure), Zürich HB (connection.to)].
function conn(): Connection {
  const bern = checkpoint('Bern', 46.95, 7.44, T_14)
  const zurich = checkpoint('Zürich HB', 47.38, 8.54, T_15)
  return {
    from: bern,
    to: zurich,
    duration: '00d00:56:00',
    transfers: 0,
    products: ['IC'],
    sections: [section(bern, zurich)],
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('TripWeatherSection', () => {
  it('shows a "Try again" retry affordance when the weather request errors', async () => {
    server.use(http.get(WEATHER_URL, () => new HttpResponse(null, { status: 500 })))
    const user = userEvent.setup()

    renderWithClient(<TripWeatherSection connection={conn()} />)
    await user.click(screen.getByRole('button', { name: 'Show weather' }))

    expect(await screen.findByText("Couldn't load weather.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('refetches and renders weather rows when "Try again" is clicked after an error', async () => {
    server.use(http.get(WEATHER_URL, () => new HttpResponse(null, { status: 500 })))
    const user = userEvent.setup()

    renderWithClient(<TripWeatherSection connection={conn()} />)
    await user.click(screen.getByRole('button', { name: 'Show weather' }))

    const retry = await screen.findByRole('button', { name: 'Try again' })

    // Swap to a success handler, then retry.
    server.use(
      http.get(WEATHER_URL, () =>
        HttpResponse.json([
          { hourly: { time: HOURS, temperature_2m: [20, 21.4, 22], weather_code: [1, 0, 2] } },
          { hourly: { time: HOURS, temperature_2m: [17, 18, 18.9], weather_code: [3, 61, 63] } },
        ]),
      ),
    )
    await user.click(retry)

    expect(await screen.findByText('Bern')).toBeInTheDocument()
    expect(screen.getByText('Zürich HB')).toBeInTheDocument()
    expect(screen.getByText('21°C')).toBeInTheDocument()
    expect(screen.getByText('Weather forecast for main stops')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows the no-data fallback for an empty-but-ok result', async () => {
    // The real hook can never yield an empty success array (fetchTripWeather maps 1:1 over
    // waypoints and the query is disabled when there are none), so the no-data branch is driven
    // by stubbing the hook to the empty-but-ok state it defends against.
    vi.spyOn(weatherHook, 'useTripWeather').mockReturnValue({
      data: [],
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof weatherHook.useTripWeather>)
    const user = userEvent.setup()

    renderWithClient(<TripWeatherSection connection={conn()} />)
    await user.click(screen.getByRole('button', { name: 'Show weather' }))

    await waitFor(() =>
      expect(screen.getByText('No weather available for this trip.')).toBeInTheDocument(),
    )
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })
})
