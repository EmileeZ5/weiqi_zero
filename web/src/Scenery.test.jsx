import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Scenery from './Scenery.jsx'
import { tilt } from './tilt.js'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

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

describe('tilt', () => {
  const card = () => {
    const el = document.createElement('div')
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 })
    return el
  }
  const angle = (el, name) => parseFloat(el.style.getPropertyValue(name))

  it('leans a card toward the pointer and lets go when it leaves', () => {
    const el = card()
    tilt.onPointerMove({ currentTarget: el, clientX: 200, clientY: 0 })
    expect(angle(el, '--ry')).toBeGreaterThan(0)
    expect(angle(el, '--rx')).toBeGreaterThan(0)
    tilt.onPointerLeave({ currentTarget: el })
    expect(el.style.getPropertyValue('--ry')).toBe('')
  })

  it('keeps still for people who ask for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const el = card()
    tilt.onPointerMove({ currentTarget: el, clientX: 200, clientY: 0 })
    expect(el.style.getPropertyValue('--ry')).toBe('')
  })
})
