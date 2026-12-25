import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AuthPanel from './AuthPanel.jsx'
import Footer from './Footer.jsx'
import Legal from './Legal.jsx'

afterEach(cleanup)

describe('legal pages', () => {
  it('says what is stored and how to delete it', () => {
    render(<Legal page="privacy" />)
    const text = screen.getByRole('article').textContent
    for (const words of ['password', 'IP address', 'Delete account', 'without an account']) expect(text).toContain(words)
  })

  it('sets a minimum age and forbids abuse', () => {
    render(<Legal page="terms" />)
    const text = screen.getByRole('article').textContent
    expect(text).toContain('13')
    expect(text).toContain('offensive')
  })

  it('is linked from the footer and when registering', async () => {
    const onNavigate = vi.fn()
    render(<Footer onNavigate={onNavigate} />)
    await userEvent.click(screen.getByRole('link', { name: 'Privacy' }))
    expect(onNavigate).toHaveBeenCalledWith('privacy')
    cleanup()

    const onLegal = vi.fn()
    render(<AuthPanel initialMode="register" onSubmit={vi.fn()} onLegal={onLegal} />)
    await userEvent.click(screen.getByRole('button', { name: 'Terms' }))
    expect(onLegal).toHaveBeenCalledWith('terms')
  })
})
