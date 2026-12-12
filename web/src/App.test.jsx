import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from './App.jsx'
import * as api from './api.js'

vi.mock('./api.js', () => ({ createGame: vi.fn(), playMove: vi.fn() }))

function makeGame(size = 9, overrides = {}) {
  return {
    id: 'g1',
    size,
    board: Array.from({ length: size }, () => Array(size).fill(0)),
    human: 'black',
    to_play: 'black',
    over: false,
    winner: null,
    score: { black: 0, white: 0 },
    ai_move: null,
    ...overrides,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
})

test('shows the setup screen first', () => {
  render(<App />)
  expect(screen.getByRole('button', { name: /start game/i })).toBeTruthy()
})

test('starting a game asks the server for the chosen size and colour', async () => {
  api.createGame.mockResolvedValue(makeGame(13))
  render(<App />)
  await userEvent.selectOptions(screen.getByLabelText(/board size/i), '13')
  await userEvent.click(screen.getByRole('button', { name: /start game/i }))
  expect(api.createGame).toHaveBeenCalledWith(13, 'black')
  await waitFor(() => expect(screen.getAllByLabelText(/^point /)).toHaveLength(169))
})

test('clicking an empty point plays it and shows the reply', async () => {
  api.createGame.mockResolvedValue(makeGame())
  const after = makeGame()
  after.board[4][4] = 1
  after.board[2][2] = -1
  after.ai_move = { row: 2, col: 2, is_pass: false }
  api.playMove.mockResolvedValue(after)

  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /start game/i }))
  await userEvent.click(await screen.findByLabelText('point 4,4'))

  expect(api.playMove).toHaveBeenCalledWith('g1', { row: 4, col: 4 })
  await waitFor(() => expect(screen.getAllByTestId('stone')).toHaveLength(2))
})

test('an illegal move shows the server message', async () => {
  api.createGame.mockResolvedValue(makeGame())
  api.playMove.mockRejectedValue(new Error('(0, 0) is suicide'))
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /start game/i }))
  await userEvent.click(await screen.findByLabelText('point 0,0'))
  expect((await screen.findByRole('alert')).textContent).toMatch(/suicide/)
})

test('the pass button sends a pass', async () => {
  api.createGame.mockResolvedValue(makeGame())
  api.playMove.mockResolvedValue(makeGame())
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /start game/i }))
  await userEvent.click(await screen.findByRole('button', { name: /pass/i }))
  expect(api.playMove).toHaveBeenCalledWith('g1', { is_pass: true })
})

test('a finished game shows the result and disables the board', async () => {
  api.createGame.mockResolvedValue(
    makeGame(9, { over: true, winner: 'white', score: { black: 0, white: 0 } }),
  )
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /start game/i }))
  expect(await screen.findByText(/white wins/i)).toBeTruthy()
  expect(screen.queryAllByLabelText(/^point /)).toHaveLength(0)
  expect(screen.getByRole('button', { name: /new game/i })).toBeTruthy()
})
