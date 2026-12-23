import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Scenery from './Scenery.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const lean = (scene) => Number(scene.style.getPropertyValue('--mx'))
const moveMouseRight = () =>
  fireEvent.pointerMove(window, { clientX: window.innerWidth, clientY: 0 })

describe('Scenery', () => {
  it('is decoration that screen readers skip', () => {
    const { container } = render(<Scenery />)
    expect(container.firstChild.getAttribute('aria-hidden')).toBe('true')
  })

  it('leans toward the mouse', async () => {
    const { container } = render(<Scenery />)
    moveMouseRight()
    await waitFor(() => expect(lean(container.firstChild)).toBeGreaterThan(0.5))
  })

  it('stays still for people who ask for reduced motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { container } = render(<Scenery />)
    moveMouseRight()
    await new Promise((done) => setTimeout(done, 100))
    expect(lean(container.firstChild)).toBe(0)
  })
})
