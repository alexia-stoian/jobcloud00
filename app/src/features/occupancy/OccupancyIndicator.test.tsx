import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OccupancyIndicator } from './OccupancyIndicator.tsx'

describe('OccupancyIndicator', () => {
  it('renders an accessible label for high occupancy', () => {
    render(<OccupancyIndicator capacity={3} />)
    expect(screen.getByLabelText('High occupancy')).toBeInTheDocument()
  })

  it('renders nothing when capacity is absent', () => {
    const { container, rerender } = render(<OccupancyIndicator capacity={null} />)
    expect(container).toBeEmptyDOMElement()

    rerender(<OccupancyIndicator capacity={undefined} />)
    expect(container).toBeEmptyDOMElement()
  })
})
