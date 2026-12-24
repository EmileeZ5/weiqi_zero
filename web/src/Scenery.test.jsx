import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Scenery from './Scenery.jsx'
import { startLandscape } from './landscape.js'

vi.mock('./landscape.js', () => ({ startLandscape: vi.fn() }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.mocked(startLandscape).mockReset()
})

describe('Scenery', () => {
  it('is decoration that screen readers skip', () => {
    const { container } = render(<Scenery />)
    expect(container.firstChild.getAttribute('aria-hidden')).toBe('true')
  })

  it('leaves the plain sky showing when 3D drawing is not available', () => {
    // jsdom has no WebGL, like an old browser.
    const { container } = render(<Scenery />)
    expect(container.querySelector('canvas')).not.toBeNull()
    expect(container.firstChild.classList.contains('ready')).toBe(false)
  })

  it('holds still when asked, and moves again afterwards', async () => {
    vi.stubGlobal('WebGLRenderingContext', class {})
    const scene = { setMoving: vi.fn(), stop: vi.fn() }
    vi.mocked(startLandscape).mockReturnValue(scene)

    const { rerender, unmount } = render(<Scenery moving={false} />)
    await waitFor(() => expect(scene.setMoving).toHaveBeenLastCalledWith(false))
    rerender(<Scenery moving />)
    expect(scene.setMoving).toHaveBeenLastCalledWith(true)
    unmount()
    expect(scene.stop).toHaveBeenCalled()
  })
})

test('the background never borrows the classes of the game-of-the-day card', async () => {
  const source = await import('./Scenery.jsx?raw')
  // `.live` styles that card; on narrow screens it squeezed the background to 440px.
  expect(source.default).not.toMatch(/'scenery live'/)
})
