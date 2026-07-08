import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ResultsListSkeleton } from './ResultsListSkeleton.tsx'

describe('ResultsListSkeleton', () => {
  it('renders an sr-only "Loading connections…" label', () => {
    render(<ResultsListSkeleton />)
    expect(screen.getByText('Loading connections…')).toBeInTheDocument()
  })

  it('renders animate-pulse placeholder cards', () => {
    const { container } = render(<ResultsListSkeleton />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })
})
