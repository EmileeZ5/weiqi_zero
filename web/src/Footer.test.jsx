import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Footer from './Footer.jsx'

afterEach(cleanup)

describe('Footer', () => {
  it('groups its links under Play, Learn and Project', () => {
    render(<Footer />)
    const footer = within(screen.getByRole('contentinfo'))
    for (const name of ['Play', 'Learn', 'Project']) {
      expect(footer.getByRole('navigation', { name })).toBeTruthy()
    }
  })

  it('switches page without reloading', async () => {
    const onNavigate = vi.fn()
    render(<Footer onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('link', { name: 'Ranked (coming soon)' }))
    expect(onNavigate).toHaveBeenCalledWith('leaderboard')
  })

  it('links to the source code in a new tab', () => {
    render(<Footer />)
    const link = screen.getByRole('link', { name: 'GitHub' })
    expect(link.getAttribute('href')).toBe('https://github.com/EmileeZ5/weiqi_zero')
    expect(link.getAttribute('target')).toBe('_blank')
  })
})
