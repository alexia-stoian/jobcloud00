import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ModeClass } from '../../lib/scoring/modes.ts'
import { ModeIcon, WalkIcon } from './icons.tsx'

const MODES: ModeClass[] = ['TRAIN', 'BUS', 'TRAM', 'METRO', 'BOAT', 'CABLE', 'OTHER']

describe('ModeIcon', () => {
  it.each(MODES)('renders an <svg> for mode %s', (mode) => {
    const { container } = render(<ModeIcon mode={mode} />)
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('forwards size/className props to the glyph', () => {
    const { container } = render(<ModeIcon mode="TRAIN" size={30} className="text-red-500" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('width', '30')
    expect(svg).toHaveClass('text-red-500')
  })
})

describe('WalkIcon', () => {
  it('renders an aria-hidden <svg>', () => {
    const { container } = render(<WalkIcon />)
    const svg = container.querySelector('svg')
    expect(svg).toBeInTheDocument()
    expect(svg).toHaveAttribute('aria-hidden', 'true')
  })
})
