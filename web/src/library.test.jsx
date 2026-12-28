import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('./api.js', () => ({ getRecord: vi.fn(), getRecords: vi.fn(), replayRecord: vi.fn(), getLibrary: vi.fn(), getLibraryGame: vi.fn() }))
import * as api from './api.js'
import About from './About.jsx'
import Games from './Games.jsx'

const found = { id: 7, black: 'Akaboshi Intetsu 7d', white: 'Honinbo Jowa 9d', result: 'W+R', date: '1835-08-13', event: '', moves: 246 }
const replay = { size: 19, black: found.black, white: found.white, result: 'W+R', date: found.date, event: '', black_setup: [], white_setup: [], moves: [], rules: '', id: '' }

beforeEach(() => {
  api.getRecords.mockReset().mockResolvedValue([])
  api.getRecord.mockReset().mockResolvedValue(replay) // the chapters preview their games
  api.getLibrary.mockReset().mockResolvedValue({ total: 120, page: 1, pages: 3, games: [found] })
  api.getLibraryGame.mockReset().mockResolvedValue(replay)
})
afterEach(cleanup)

test('the library is searched by player and year, turned page by page, and opens games', async () => {
  render(<Games />)
  await userEvent.click(screen.getByRole('button', { name: 'Game library' }))
  expect(await screen.findByText('120 games')).toBeTruthy()
  await userEvent.type(screen.getByRole('textbox', { name: 'Player' }), 'Jowa')
  await userEvent.type(screen.getByRole('spinbutton', { name: 'From year' }), '1835')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(api.getLibrary).toHaveBeenLastCalledWith({ player: 'Jowa', since: '1835', page: 1 })
  await userEvent.click(await screen.findByRole('button', { name: 'Next page' }))
  expect(api.getLibrary).toHaveBeenLastCalledWith({ player: 'Jowa', since: '1835', page: 2 })

  await userEvent.click(await screen.findByRole('button', { name: /Akaboshi Intetsu 7d/ }))
  expect(api.getLibraryGame).toHaveBeenCalledWith(7)
  await userEvent.click(await screen.findByRole('button', { name: '← Back to results' }))
  expect(screen.getByRole('textbox', { name: 'Player' }).value).toBe('Jowa') // nothing lost
})

test('a moment in a chapter leads to its games in the library', async () => {
  const onSearch = vi.fn()
  render(<About onSearch={onSearch} />)
  await userEvent.click(screen.getByRole('button', { name: 'Schemes and ghosts' }))
  await userEvent.click(screen.getByRole('button', { name: 'The game in the library ›' }))
  const filters = { player: 'Akaboshi', opponent: 'Jowa', since: '1835', until: '1835' }
  expect(onSearch).toHaveBeenCalledWith(filters)

  cleanup()
  render(<Games initialSearch={filters} />) // where that lands
  expect(api.getLibrary).toHaveBeenLastCalledWith({ ...filters, page: 1 })
  expect(screen.getByRole('textbox', { name: 'Player' }).value).toBe('Akaboshi')
})
