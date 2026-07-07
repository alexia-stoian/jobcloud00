import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse, delay } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { useState, type ReactNode } from 'react'
import { server } from '../../test/setup.ts'
import locationsZuer from '../../test/fixtures/locations-zuer.json' with { type: 'json' }
import type { Station } from '../../api/types.ts'
import { StationInput } from './StationInput.tsx'

const LOCATIONS_URL = 'https://transport.opendata.ch/v1/locations'

const zurichHB: Station = {
  id: '8503000',
  name: 'Zürich HB',
  coordinate: { type: 'WGS84', x: 47.377847, y: 8.540502 },
  icon: 'train',
}

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

/** Controlled harness so onSelect updates the rendered selectedStation. */
function Harness({
  onSelect,
  initial = null,
}: {
  onSelect: (s: Station | null) => void
  initial?: Station | null
}) {
  const [selected, setSelected] = useState<Station | null>(initial)
  return (
    <StationInput
      label="From"
      inputId="from"
      selectedStation={selected}
      onSelect={(s) => {
        setSelected(s)
        onSelect(s)
      }}
    />
  )
}

describe('StationInput', () => {
  it('renders suggestion rows from the API after typing ≥2 chars', async () => {
    server.use(http.get(LOCATIONS_URL, () => HttpResponse.json(locationsZuer)))
    const user = userEvent.setup()
    render(<Harness onSelect={vi.fn()} />, { wrapper: makeWrapper() })

    await user.type(screen.getByRole('combobox'), 'Zür')

    expect(await screen.findByText('Zürich HB')).toBeInTheDocument()
    const listbox = screen.getByRole('listbox')
    expect(within(listbox).getAllByRole('option').length).toBeGreaterThan(0)
  })

  it('clicking a suggestion emits the full Station with the stable id and collapses the list', async () => {
    server.use(http.get(LOCATIONS_URL, () => HttpResponse.json(locationsZuer)))
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSelect={onSelect} />, { wrapper: makeWrapper() })

    await user.type(screen.getByRole('combobox'), 'Zür')
    await user.click(await screen.findByText('Zürich HB'))

    expect(onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: '8503000', name: 'Zürich HB' }),
    )
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveValue('Zürich HB')
  })

  it('selecting with ArrowDown + Enter stores the stable id (D-06)', async () => {
    server.use(http.get(LOCATIONS_URL, () => HttpResponse.json(locationsZuer)))
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSelect={onSelect} />, { wrapper: makeWrapper() })

    const input = screen.getByRole('combobox')
    await user.type(input, 'Zür')
    await screen.findByText('Zürich HB')
    await user.keyboard('{ArrowDown}{Enter}')

    expect(onSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: '8503000' }),
    )
  })

  it('clearing the input after a selection calls onSelect(null)', async () => {
    server.use(http.get(LOCATIONS_URL, () => HttpResponse.json(locationsZuer)))
    const onSelect = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSelect={onSelect} initial={zurichHB} />, {
      wrapper: makeWrapper(),
    })

    const input = screen.getByRole('combobox')
    expect(input).toHaveValue('Zürich HB')
    await user.clear(input)

    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('shows the min-chars hint at 1 character', async () => {
    const user = userEvent.setup()
    render(<Harness onSelect={vi.fn()} />, { wrapper: makeWrapper() })

    await user.type(screen.getByRole('combobox'), 'z')
    expect(
      (await screen.findAllByText('Type at least 2 letters to search')).length,
    ).toBeGreaterThan(0)
  })

  it('shows the loading state copy while the request is in flight', async () => {
    server.use(
      http.get(LOCATIONS_URL, async () => {
        await delay('infinite')
        return HttpResponse.json(locationsZuer)
      }),
    )
    const user = userEvent.setup()
    render(<Harness onSelect={vi.fn()} />, { wrapper: makeWrapper() })

    await user.type(screen.getByRole('combobox'), 'Zür')
    expect((await screen.findAllByText('Searching…')).length).toBeGreaterThan(0)
  })

  it('shows the empty state copy when no stations match', async () => {
    server.use(http.get(LOCATIONS_URL, () => HttpResponse.json({ stations: [] })))
    const user = userEvent.setup()
    render(<Harness onSelect={vi.fn()} />, { wrapper: makeWrapper() })

    await user.type(screen.getByRole('combobox'), 'xyzzy')
    expect((await screen.findAllByText('No stations found')).length).toBeGreaterThan(0)
    expect(
      screen.getByText('Check the spelling or try a nearby stop.'),
    ).toBeInTheDocument()
  })

  it('shows the error state copy when the request fails', async () => {
    server.use(
      http.get(LOCATIONS_URL, () => new HttpResponse(null, { status: 500 })),
    )
    const user = userEvent.setup()
    render(<Harness onSelect={vi.fn()} />, { wrapper: makeWrapper() })

    await user.type(screen.getByRole('combobox'), 'Zür')
    expect(
      (await screen.findAllByText("Couldn't load suggestions. Try again.")).length,
    ).toBeGreaterThan(0)
  })

  it('exposes combobox ARIA and manages aria-activedescendant + Escape', async () => {
    server.use(http.get(LOCATIONS_URL, () => HttpResponse.json(locationsZuer)))
    const user = userEvent.setup()
    render(<Harness onSelect={vi.fn()} />, { wrapper: makeWrapper() })

    const input = screen.getByRole('combobox')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(input).toHaveAttribute('aria-controls', 'from-listbox')

    await user.type(input, 'Zür')
    await screen.findByText('Zürich HB')
    expect(input).toHaveAttribute('aria-expanded', 'true')

    await user.keyboard('{ArrowDown}')
    expect(input).toHaveAttribute('aria-activedescendant', 'from-opt-0')

    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument(),
    )
    expect(input).toHaveAttribute('aria-expanded', 'false')
  })
})
