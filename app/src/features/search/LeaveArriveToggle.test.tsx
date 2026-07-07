import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LeaveArriveToggle } from './LeaveArriveToggle.tsx'

describe('LeaveArriveToggle', () => {
  it('renders both options with exact copy', () => {
    render(<LeaveArriveToggle value={0} onChange={vi.fn()} />)
    expect(screen.getByRole('radio', { name: 'Leave at' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Arrive by' })).toBeInTheDocument()
  })

  it('marks the option matching value as checked', () => {
    render(<LeaveArriveToggle value={1} onChange={vi.fn()} />)
    expect(screen.getByRole('radio', { name: 'Arrive by' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Leave at' })).not.toBeChecked()
  })

  it('calls onChange(1) when Arrive by is clicked', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<LeaveArriveToggle value={0} onChange={onChange} />)
    await user.click(screen.getByRole('radio', { name: 'Arrive by' }))
    expect(onChange).toHaveBeenCalledWith(1)
  })

  it('calls onChange(0) when Leave at is clicked', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<LeaveArriveToggle value={1} onChange={onChange} />)
    await user.click(screen.getByRole('radio', { name: 'Leave at' }))
    expect(onChange).toHaveBeenCalledWith(0)
  })

  it('is a radiogroup with two radios and arrow-key navigation', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<LeaveArriveToggle value={0} onChange={onChange} />)

    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(2)

    screen.getByRole('radio', { name: 'Leave at' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenCalledWith(1)
  })
})
