import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from './App.jsx'
import * as api from './api.js'
import { getToken, setToken } from './session.js'

vi.mock('./api.js', () => ({
  createGame: vi.fn(),
  playMove: vi.fn(),
  register: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
  getLeaderboard: vi.fn(),
}))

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
    rated: false,
    rating_change: null,
    ...overrides,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  window.localStorage.clear()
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


// ------------------------------------------------------------ accounts

const account = (overrides = {}) => ({
  username: 'alice',
  ratings: { 9: 1200, 13: 1200, 19: 1200 },
  ...overrides,
})

async function logIn(name = 'alice', password = 'long enough pw') {
  await userEvent.click(screen.getByRole('button', { name: /log in \/ register/i }))
  await userEvent.type(screen.getByLabelText(/username/i), name)
  await userEvent.type(screen.getByLabelText(/password/i), password)
  await userEvent.click(screen.getByRole('button', { name: /^log in$/i }))
}

test('guests see a log in link', () => {
  render(<App />)
  expect(screen.getByRole('button', { name: /log in \/ register/i })).toBeTruthy()
})

test('logging in shows the name and rating and keeps the token', async () => {
  api.login.mockResolvedValue({ ...account(), token: 'tok123' })
  render(<App />)
  await logIn()
  expect(api.login).toHaveBeenCalledWith('alice', 'long enough pw')
  expect(await screen.findByText(/alice/)).toBeTruthy()
  expect(screen.getByText(/rating 1200/i)).toBeTruthy()
  expect(getToken()).toBe('tok123')
})

test('a failed login shows the error and stays logged out', async () => {
  api.login.mockRejectedValue(new Error('wrong username or password'))
  render(<App />)
  await logIn()
  expect((await screen.findByRole('alert')).textContent).toMatch(/wrong username/)
  expect(getToken()).toBeNull()
})

test('registering calls the register endpoint', async () => {
  api.register.mockResolvedValue({ ...account({ username: 'newbie' }), token: 'tok9' })
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /log in \/ register/i }))
  await userEvent.click(screen.getByRole('button', { name: /create an account/i }))
  await userEvent.type(screen.getByLabelText(/username/i), 'newbie')
  await userEvent.type(screen.getByLabelText(/password/i), 'long enough pw')
  await userEvent.click(screen.getByRole('button', { name: /^register$/i }))
  expect(api.register).toHaveBeenCalledWith('newbie', 'long enough pw')
  expect(await screen.findByText(/newbie/)).toBeTruthy()
})

test('a saved token logs you in when the page loads', async () => {
  setToken('saved')
  api.getMe.mockResolvedValue(account({ username: 'carol' }))
  render(<App />)
  expect(await screen.findByText(/carol/)).toBeTruthy()
})

test('an expired saved token is forgotten', async () => {
  setToken('stale')
  const error = new Error('invalid or expired token')
  error.status = 401
  api.getMe.mockRejectedValue(error)
  render(<App />)
  await waitFor(() => expect(getToken()).toBeNull())
  expect(screen.getByRole('button', { name: /log in \/ register/i })).toBeTruthy()
})

test('a server that is down does not throw away the saved token', async () => {
  setToken('keep-me')
  api.getMe.mockRejectedValue(new Error('Could not reach the server. Is it running?'))
  render(<App />)
  await waitFor(() => expect(api.getMe).toHaveBeenCalled())
  expect(getToken()).toBe('keep-me')
})

test('logging out forgets the token and returns to guest', async () => {
  setToken('saved')
  api.getMe.mockResolvedValue(account())
  api.logout.mockResolvedValue(null)
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: /log out/i }))
  expect(api.logout).toHaveBeenCalled()
  expect(getToken()).toBeNull()
  expect(await screen.findByRole('button', { name: /log in \/ register/i })).toBeTruthy()
})

test('a finished rated game shows the rating change and refreshes the rating', async () => {
  setToken('saved')
  api.getMe.mockResolvedValueOnce(account())
  api.createGame.mockResolvedValue(
    makeGame(9, { over: true, winner: 'black', rated: true, rating_change: 7.7 }),
  )
  api.getMe.mockResolvedValue(account({ ratings: { 9: 1208, 13: 1200, 19: 1200 } }))
  render(<App />)
  await screen.findByText(/alice/)
  await userEvent.click(screen.getByRole('button', { name: /start game/i }))
  expect(await screen.findByText(/\+7\.7/)).toBeTruthy()
  expect(await screen.findByText(/rating 1208/i)).toBeTruthy()
})

test('a finished guest game suggests logging in', async () => {
  api.createGame.mockResolvedValue(makeGame(9, { over: true, winner: 'white' }))
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /start game/i }))
  expect(await screen.findByText(/log in to get a rating/i)).toBeTruthy()
})

test('the leaderboard lists players and reloads for another size', async () => {
  api.getLeaderboard.mockResolvedValue([
    { rank: 1, username: 'zed', rating: 1300, games: 5 },
    { rank: 2, username: 'amy', rating: 1250, games: 3 },
  ])
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /leaderboard/i }))
  expect(await screen.findByText('zed')).toBeTruthy()
  expect(screen.getByText('1250')).toBeTruthy()
  expect(api.getLeaderboard).toHaveBeenCalledWith(9)

  api.getLeaderboard.mockResolvedValue([])
  await userEvent.selectOptions(screen.getByLabelText(/board size/i), '13')
  expect(api.getLeaderboard).toHaveBeenCalledWith(13)
  expect(await screen.findByText(/no rated games yet/i)).toBeTruthy()
})
