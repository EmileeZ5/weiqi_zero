import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GamePage from './GamePage.jsx'
import { saveSetting } from './settings.js'

const empty = () => Array.from({ length: 9 }, () => Array(9).fill(0))
const side = (total) => ({ stones: total, territory: 0, captures: 0, total })
const live = {
  id: 'g1', size: 9, board: empty(), territory: empty(), moves: [], mode: 'local', you: 'both', human: 'both',
  to_play: 'black', over: false, winner: null, komi: 7.5, scoring: 'chinese', waiting: false,
  detail: { black: side(3), white: side(2) }, score: { black: 3, white: 2 },
}
const ended = { ...live, over: true, winner: 'white' }
const page = (game) => <GamePage game={game} onLeave={() => {}} />

beforeEach(() => {
  window.localStorage.clear()
  saveSetting('animations', false) // jump straight to the last step
})

test('when a game ends, the result is counted out over the board', async () => {
  const { rerender } = render(page(live))
  expect(screen.queryByRole('dialog')).toBeNull()
  rerender(page(ended))
  const card = screen.getByRole('dialog', { name: 'Final score' })
  expect(card.textContent).toContain('White wins by 6.5')
  await userEvent.click(screen.getByRole('button', { name: 'See the board' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Show the count again' }))
  expect(screen.getByRole('dialog')).toBeTruthy()
})

test('a game that was already over does not replay the ending by itself', () => {
  render(page(ended))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('a resignation ends with the winner, without a count', () => {
  const { rerender } = render(page(live))
  rerender(page({ ...ended, resigned: 'black' }))
  expect(screen.getByRole('dialog').textContent).toContain('Black resigned. White wins.')
})
