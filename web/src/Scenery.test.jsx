import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Scenery from './Scenery.jsx'

afterEach(cleanup)

describe('Scenery', () => {
  it('is decoration that screen readers skip', () => {
    const { container } = render(<Scenery />)
    expect(container.firstChild.getAttribute('aria-hidden')).toBe('true')
  })

  it('shows the still painting when 3D drawing is not available', () => {
    // jsdom has no WebGL, like an old browser.
    const { container } = render(<Scenery />)
    expect(container.querySelector('img.still')).not.toBeNull()
    expect(container.firstChild.classList.contains('live')).toBe(false)
  })
})
