import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Petals from './Petals.jsx'
import ScrollIntro from './ScrollIntro.jsx'
import { isMuted, playClack, setMuted } from './sound.js'
import { stoneChanges } from './stones.js'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('stoneChanges', () => {
  it('lists the stones that appeared and the stones that were captured', () => {
    const before = [[0, -1], [0, 0]]
    const after = [[1, 0], [0, 0]]
    expect(stoneChanges(before, after)).toEqual({
      placed: [{ row: 0, col: 0, value: 1 }],
      captured: [{ row: 0, col: 1, value: -1 }],
    })
  })

  it('reports nothing for the first board or a different size', () => {
    const none = { placed: [], captured: [] }
    expect(stoneChanges(null, [[1]])).toEqual(none)
    expect(stoneChanges([[0]], [[1, 0], [0, 0]])).toEqual(none)
  })
})

describe('sound', () => {
  it('remembers being muted', () => {
    expect(isMuted()).toBe(false)
    setMuted(true)
    expect(isMuted()).toBe(true)
  })

  it('does nothing where the browser cannot play audio', () => {
    expect(() => playClack()).not.toThrow()
  })
})

describe('ScrollIntro', () => {
  it('can be skipped with a click', () => {
    const { container } = render(<ScrollIntro />)
    fireEvent.click(container.querySelector('.unroll'))
    expect(container.querySelector('.unroll')).toBeNull()
  })

  it('does not play for people who ask for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(render(<ScrollIntro />).container.firstChild).toBeNull()
  })
})

describe('Petals', () => {
  it('drops blossoms that screen readers skip', () => {
    const { container } = render(<Petals />)
    expect(container.firstChild.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelectorAll('.petal').length).toBeGreaterThan(10)
  })
})
