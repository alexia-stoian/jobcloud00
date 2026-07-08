import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary.tsx'

function Boom(): never {
  throw new Error('boom')
}

describe('ErrorBoundary', () => {
  it('renders the fallback when a child throws during render', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ErrorBoundary fallback={<p>fallback text</p>}>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByText('fallback text')).toBeInTheDocument()
    spy.mockRestore()
  })

  it('renders children unchanged when nothing throws', () => {
    render(
      <ErrorBoundary fallback={<p>fallback text</p>}>
        <p>healthy child</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText('healthy child')).toBeInTheDocument()
    expect(screen.queryByText('fallback text')).not.toBeInTheDocument()
  })
})
