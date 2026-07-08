import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { server } from '../../test/setup.ts'
import { handlers } from '../../test/msw/handlers.ts'
import { SearchBar } from './SearchBar.tsx'

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

type User = ReturnType<typeof userEvent.setup>

async function selectStation(
  user: User,
  fieldName: 'From' | 'To',
  query: string,
  optionName: string,
) {
  const input = screen.getByRole('combobox', { name: fieldName })
  await user.click(input)
  await user.type(input, query)
  const listbox = await screen.findByRole('listbox')
  await user.click(await within(listbox).findByText(optionName))
}

describe('SearchBar', () => {
  it('renders From/To inputs, swap, date + time fields and Search button', () => {
    server.use(...handlers)
    render(<SearchBar />, { wrapper: makeWrapper() })

    expect(screen.getByRole('combobox', { name: 'From' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'To' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Swap start and destination' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Date')).toBeInTheDocument()
    expect(screen.getByLabelText('Leave at')).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Search connections' }),
    ).toBeInTheDocument()
  })

  it('gates the Search button until both stations are selected (D-12)', async () => {
    server.use(...handlers)
    const user = userEvent.setup()
    render(<SearchBar />, { wrapper: makeWrapper() })

    const search = screen.getByRole('button', { name: 'Search connections' })
    expect(search).toHaveAttribute('aria-disabled', 'true')

    await selectStation(user, 'From', 'Zür', 'Zürich HB')
    expect(search).toHaveAttribute('aria-disabled', 'true')

    await selectStation(user, 'To', 'Zür', 'Zürich Oerlikon')
    expect(search).toHaveAttribute('aria-disabled', 'false')
  })

  it('shows no validation errors before the first submit (D-11)', async () => {
    server.use(...handlers)
    const user = userEvent.setup()
    render(<SearchBar />, { wrapper: makeWrapper() })

    await selectStation(user, 'From', 'Zür', 'Zürich HB')
    expect(screen.queryByText('Add a destination.')).not.toBeInTheDocument()
    expect(screen.queryByText('Add a starting station.')).not.toBeInTheDocument()
  })

  it('submitting with an empty To shows the error and does not search', async () => {
    server.use(...handlers)
    const user = userEvent.setup()
    render(<SearchBar />, { wrapper: makeWrapper() })

    await selectStation(user, 'From', 'Zür', 'Zürich HB')
    await user.click(screen.getByRole('button', { name: 'Search connections' }))

    expect(await screen.findByText('Add a destination.')).toBeInTheDocument()
    expect(
      screen.queryByRole('listbox', { name: 'Connections' }),
    ).not.toBeInTheDocument()
  })

  it('submitting identical stations shows the different-stations error (D-11)', async () => {
    server.use(...handlers)
    const user = userEvent.setup()
    render(<SearchBar />, { wrapper: makeWrapper() })

    await selectStation(user, 'From', 'Zür', 'Zürich HB')
    await selectStation(user, 'To', 'Zür', 'Zürich HB')
    await user.click(screen.getByRole('button', { name: 'Search connections' }))

    expect(
      (await screen.findAllByText('Start and destination must be different.'))
        .length,
    ).toBeGreaterThan(0)
    expect(
      screen.queryByRole('listbox', { name: 'Connections' }),
    ).not.toBeInTheDocument()
  })

  it('swaps the resolved From/To stations in one click (D-10)', async () => {
    server.use(...handlers)
    const user = userEvent.setup()
    render(<SearchBar />, { wrapper: makeWrapper() })

    await selectStation(user, 'From', 'Zür', 'Zürich HB')
    await selectStation(user, 'To', 'Zür', 'Zürich Oerlikon')

    await user.click(
      screen.getByRole('button', { name: 'Swap start and destination' }),
    )

    expect(screen.getByRole('combobox', { name: 'From' })).toHaveValue(
      'Zürich Oerlikon',
    )
    expect(screen.getByRole('combobox', { name: 'To' })).toHaveValue('Zürich HB')
  })

  it('clears the stale text when a swap leaves one field empty (D-10)', async () => {
    server.use(...handlers)
    const user = userEvent.setup()
    render(<SearchBar />, { wrapper: makeWrapper() })

    await selectStation(user, 'From', 'Zür', 'Zürich HB')

    await user.click(
      screen.getByRole('button', { name: 'Swap start and destination' }),
    )

    expect(screen.getByRole('combobox', { name: 'From' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'To' })).toHaveValue('Zürich HB')
  })

  it('renders ranked results on a valid submit (SEARCH-06)', async () => {
    server.use(...handlers)
    const user = userEvent.setup()
    render(<SearchBar />, { wrapper: makeWrapper() })

    await selectStation(user, 'From', 'Zür', 'Zürich HB')
    await selectStation(user, 'To', 'Zür', 'Zürich Oerlikon')

    const search = screen.getByRole('button', { name: 'Search connections' })
    await waitFor(() => expect(search).toHaveAttribute('aria-disabled', 'false'))
    await user.click(search)

    expect(
      await screen.findByRole('listbox', { name: 'Connections' }),
    ).toBeInTheDocument()
  })
})
