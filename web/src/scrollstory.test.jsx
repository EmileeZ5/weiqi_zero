import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'

vi.mock('./api.js', () => ({ getRecord: vi.fn() }))
import * as api from './api.js'
import Story from './Story.jsx'
import { CHAPTERS } from './stories.js'

const game = CHAPTERS.find((chapter) => chapter.id === 'houses').games[0]
const record = {
  size: 19,
  black: 'Akaboshi Intetsu',
  white: 'Honinbo Jowa',
  black_setup: [],
  white_setup: [],
  // Stones along the top rows, clear of the points the lines use.
  moves: Array.from({ length: 246 }, (_, n) => ({ color: n % 2 ? 'white' : 'black', point: n < 38 ? [Math.floor(n / 19), n % 19] : null, captured: [] })),
}

afterEach(cleanup)

test('the story moves the board, and shows the line that was not played', async () => {
  api.getRecord.mockResolvedValue(record)
  render(<Story game={game} onBack={() => {}} />)
  for (const section of game.sections) expect(await screen.findByRole('heading', { name: section.title })).toBeTruthy()
  expect(screen.getByRole('img', { name: 'Who was ahead, move by move' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Show move 89' }))
  expect(screen.getByText('Move 89 of 246')).toBeTruthy()

  const stones = screen.getAllByTestId('stone').length
  await userEvent.click(screen.getByRole('button', { name: 'KataGo’s line at move 89' }))
  expect(screen.getAllByTestId('number').map((each) => each.textContent)).toEqual(['1', '2', '3', '4', '5'])
  expect(screen.getAllByTestId('stone').length).toBe(stones + 5) // from before the move that was played
  await userEvent.click(screen.getByRole('button', { name: 'Next move' }))
  expect(screen.queryByTestId('number')).toBeNull()
})
