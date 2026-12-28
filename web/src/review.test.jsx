import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import ReplayViewer from './ReplayViewer.jsx'
import { analyseGame, reviewMove } from './api.js'

vi.mock('./api.js', () => ({ analyseGame: vi.fn(), reviewMove: vi.fn() }))

const replay = {
  size: 9, black: 'Ann', white: 'Bo', result: 'B+R', date: '', event: '', komi: 6.5, black_setup: [], white_setup: [],
  moves: [{ color: 'black', point: [4, 4], captured: [] }, { color: 'white', point: [2, 2], captured: [] }],
}

// The braces matter: Vitest calls whatever beforeEach returns when the test ends.
beforeEach(() => {
  vi.mocked(analyseGame).mockReset()
  vi.mocked(reviewMove).mockReset()
})

test('a reviewed game can be analysed, showing who was ahead at each move', async () => {
  vi.mocked(analyseGame).mockResolvedValue({ leads: [3, -8] })
  render(<ReplayViewer replay={replay} onClose={() => {}} />)
  expect(screen.queryByRole('img', { name: 'Who was ahead, move by move' })).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'Analyse game' }))

  expect(await screen.findByRole('img', { name: 'Who was ahead, move by move' })).toBeTruthy()
  expect(analyseGame).toHaveBeenCalledWith(replay)
  expect(screen.getByText('Black ahead')).toBeTruthy()
  expect(screen.getByText('White ahead')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Last move' }))
  expect(screen.getByText('White ahead by about 8')).toBeTruthy()
})

test('says why when the game cannot be analysed', async () => {
  vi.mocked(analyseGame).mockRejectedValue(new Error('Analysis is not available on this server'))
  render(<ReplayViewer replay={replay} onClose={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Analyse game' }))
  expect((await screen.findByRole('alert')).textContent).toContain('not available')
})

test('a game still being played is not offered analysis', () => {
  render(<ReplayViewer replay={{ ...replay, id: 'abc', result: '' }} onClose={() => {}} />)
  expect(screen.queryByRole('button', { name: 'Analyse game' })).toBeNull()
})

const longer = {
  ...replay,
  moves: [[4, 4], [2, 2], [6, 6], [2, 6], [6, 2]].map((point, at) => ({ color: at % 2 ? 'white' : 'black', point, captured: [] })),
}

test('lists the key mistakes, checked by a closer look, and shows what was better', async () => {
  // Moves 2 and 4 look bad at first glance; only move 4 still does when searched.
  vi.mocked(analyseGame).mockResolvedValue({ leads: [0, 9, 9, 21, 21] })
  vi.mocked(reviewMove).mockImplementation(async (game, move) => (move === 4 ? { best: [4, 6], loss: 11.6 } : { best: [3, 3], loss: 0.4 }))
  render(<ReplayViewer replay={longer} onClose={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Analyse game' }))

  await userEvent.click(await screen.findByRole('button', { name: 'Move 4: White lost about 12' }))

  expect(screen.queryByRole('button', { name: /Move 2:/ })).toBeNull()
  expect(screen.getByText('Move 3 of 5')).toBeTruthy()
  expect(screen.getByText('White played G7. KataGo preferred G5, about 12 points better.')).toBeTruthy()
  expect(screen.getByTestId('suggestion')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }))
  expect(screen.queryByTestId('suggestion')).toBeNull()
})

test('asks what would have been better at any position', async () => {
  vi.mocked(analyseGame).mockResolvedValue({ leads: [0, 0, 0, 0, 0] })
  vi.mocked(reviewMove).mockResolvedValue({ best: [4, 4], loss: 0 })
  render(<ReplayViewer replay={longer} onClose={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Analyse game' }))
  expect(await screen.findByText('No big mistakes found.')).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'Show a better move' }))

  expect(reviewMove).toHaveBeenCalledWith(longer, 1)
  expect(await screen.findByText('Black played E5, which was as good as any move.')).toBeTruthy()
})

test('the mistakes panel keeps the same parts at every move, so nothing jumps', async () => {
  vi.mocked(analyseGame).mockResolvedValue({ leads: [0, 0, 0, 0, 0] })
  render(<ReplayViewer replay={longer} onClose={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Analyse game' }))
  await screen.findByText('No big mistakes found.')
  await userEvent.click(screen.getByRole('button', { name: 'Last move' }))
  expect(screen.getByRole('button', { name: 'Show a better move' }).disabled).toBe(true)
})
