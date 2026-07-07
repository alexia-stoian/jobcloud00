import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DateTimePicker } from './DateTimePicker.tsx'

describe('DateTimePicker', () => {
  it('renders a native datetime-local input reflecting the value prop', () => {
    render(
      <DateTimePicker value="2026-07-07T16:05" onChange={vi.fn()} inputId="when" />,
    )
    const input = screen.getByLabelText('When')
    expect(input).toHaveAttribute('type', 'datetime-local')
    expect(input).toHaveValue('2026-07-07T16:05')
  })

  it('calls onChange with the new value when edited', () => {
    const onChange = vi.fn()
    render(
      <DateTimePicker value="2026-07-07T16:05" onChange={onChange} inputId="when" />,
    )
    fireEvent.change(screen.getByLabelText('When'), {
      target: { value: '2026-08-01T09:30' },
    })
    expect(onChange).toHaveBeenCalledWith('2026-08-01T09:30')
  })

  it('is accessibly labelled', () => {
    render(
      <DateTimePicker value="2026-07-07T16:05" onChange={vi.fn()} inputId="when" />,
    )
    expect(screen.getByLabelText('When')).toBeInTheDocument()
  })
})
