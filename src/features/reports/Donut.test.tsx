import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Donut, type Arc } from './Donut'

const arc = (key: string, over: Partial<Arc> = {}): Arc => ({ key, arc: 0.5, color: 'purple', opacity: 1, icon: 'shopping-cart', ...over })

describe('Donut', () => {
  it('draws an icon on each arc', () => {
    const { container } = render(<Donut arcs={[arc('a'), arc('b')]} />)
    expect(container.querySelectorAll('path[data-arc]')).toHaveLength(2)
    expect(container.querySelectorAll('g[data-arc-icon] svg')).toHaveLength(2)
  })

  it('emphasises the selected arc and dims the others', () => {
    const { container } = render(<Donut arcs={[arc('a', { opacity: 0.5, selected: true }), arc('b')]} />)
    const [a, b] = [...container.querySelectorAll('path[data-arc]')] as [Element, Element]
    expect(a.getAttribute('stroke-opacity')).toBe('1')
    expect(Number(b.getAttribute('stroke-opacity'))).toBeLessThan(0.3)
    expect(Number(a.getAttribute('stroke-width'))).toBeGreaterThan(Number(b.getAttribute('stroke-width')))
  })

  it('selects an arc when it is tapped, through its icon too', () => {
    const onSelect = vi.fn<() => void>()
    const { container } = render(<Donut arcs={[arc('a', { onSelect }), arc('b')]} />)
    fireEvent.click(container.querySelector('path[data-arc="a"]')!)
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(container.querySelector('g[data-arc-icon]')!.getAttribute('pointer-events')).toBe('none')
  })
})
