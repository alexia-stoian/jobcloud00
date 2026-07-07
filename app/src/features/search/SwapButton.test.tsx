import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SwapButton } from './SwapButton.tsx'

describe('SwapButton', () => {
  it('renders a button with the exact accessible name', () => {
    render(<SwapButton onClick={vi.fn()} />)
    expect(
      screen.getByRole('button', { name: 'Swap start and destination' }),
    ).toBeInTheDocument()
  })

  it('calls onClick exactly once when clicked', async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()
    render(<SwapButton onClick={onClick} />)
    await user.click(
      screen.getByRole('button', { name: 'Swap start and destination' }),
    )
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not fire onClick when disabled', async () => {
    const onClick = vi.fn()
    const user = userEvent.setup()
    render(<SwapButton onClick={onClick} disabled />)
    await user.click(
      screen.getByRole('button', { name: 'Swap start and destination' }),
    )
    expect(onClick).not.toHaveBeenCalled()
  })
})
