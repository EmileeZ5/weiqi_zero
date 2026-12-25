import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SaveGame from './SaveGame.jsx'
import { loadLibrary } from './library.js'

vi.mock('./sgf.js', async (original) => ({ ...(await original()), downloadSgf: vi.fn() }))

const replay = {
  size: 9,
  black: 'Ann',
  white: 'Bo',
  result: 'B+R',
  date: '2026-12-25',
  moves: [{ color: 'black', point: [4, 4] }],
}

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

describe('saving a game', () => {
  it('also puts it in My games, once', async () => {
    render(<SaveGame replay={replay} />)
    await userEvent.click(screen.getByRole('button', { name: 'Download SGF' }))
    await userEvent.click(screen.getByRole('button', { name: 'Download SGF' }))

    const { games } = loadLibrary()
    expect(games).toHaveLength(1)
    expect(games[0]).toMatchObject({ black: 'Ann', white: 'Bo', folder: '', moves: 1, name: 'Ann-vs-Bo-2026-12-25' })
    expect(games[0].sgf).toContain(';B[ee]')
    expect(screen.getByRole('status').textContent).toBe('Saved to My games')
  })
})
