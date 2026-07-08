/**
 * Phase 8 Trip Realtime tests live beside the deletable realtime feature files.
 */
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DelayBadge } from './DelayBadge.tsx'

describe('DelayBadge', () => {
  it('shows a formatted positive delay', () => {
    render(<DelayBadge delayMinutes={5} />)
    expect(screen.getByText('+5′')).toBeInTheDocument()
  })

  it('renders nothing for zero and null delays', () => {
    const { container, rerender } = render(<DelayBadge delayMinutes={0} />)
    expect(container).toBeEmptyDOMElement()

    rerender(<DelayBadge delayMinutes={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})