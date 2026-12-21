import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from './App.jsx'
import * as api from './api.js'
import { getSeat, setSeat } from './seats.js'
import { getToken, setToken } from './session.js'

vi.mock('./api.js', () => ({
  createGame: vi.fn(),
  getGame: vi.fn(),
  joinGame: vi.fn(),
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
    last_move: null,
    mode: 'ai',
    you: 'black',
    waiting: false,
    seat_token: null,
    rated: false,
    rating_change: null,
    ...overrides,
  }
}

const card = (name) => screen.getByRole('region', { name })
const startAi = () =>
  userEvent.click(within(card(/play the computer/i)).getByRole('button', { name: /start game/i }))

beforeEach(() => {
  vi.resetAllMocks()
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})

// ----------------------------------------------------------- home screen

test('the home screen offers three ways to play', () => {
  render(<App />)
  expect(card(/two players, one computer/i)).toBeTruthy()
  expect(card(/play a friend online/i)).toBeTruthy()
  expect(card(/play the computer/i)).toBeTruthy()
})

// ------------------------------------------------------- against the AI

test('starting a game against the computer asks for the chosen size and colour', async () => {
  api.createGame.mockResolvedValue(makeGame(13))
  render(<App />)
  const ai = within(card(/play the computer/i))
  await userEvent.selectOptions(ai.getByLabelText(/board size/i), '13')
  await userEvent.click(ai.getByRole('button', { name: /start game/i }))
  expect(api.createGame).toHaveBeenCalledWith(13, 'black', 'ai')
  await waitFor(() => expect(screen.getAllByLabelText(/^point /)).toHaveLength(169))
})

test('clicking an empty point plays it and shows the reply', async () => {
  api.createGame.mockResolvedValue(makeGame())
  const after = makeGame()
  after.board[4][4] = 1
  after.board[2][2] = -1
  after.last_move = { row: 2, col: 2, is_pass: false }
  api.playMove.mockResolvedValue(after)

  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByLabelText('point 4,4'))

  expect(api.playMove).toHaveBeenCalledWith('g1', { row: 4, col: 4 }, null)
  await waitFor(() => expect(screen.getAllByTestId('stone')).toHaveLength(2))
  expect(screen.getByTestId('last-move')).toBeTruthy()
})

test('an illegal move shows the server message', async () => {
  api.createGame.mockResolvedValue(makeGame())
  api.playMove.mockRejectedValue(new Error('(0, 0) is suicide'))
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByLabelText('point 0,0'))
  expect((await screen.findByRole('alert')).textContent).toMatch(/suicide/)
})

test('the pass button sends a pass', async () => {
  api.createGame.mockResolvedValue(makeGame())
  api.playMove.mockResolvedValue(makeGame())
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByRole('button', { name: /^pass$/i }))
  expect(api.playMove).toHaveBeenCalledWith('g1', { is_pass: true }, null)
})

test('a finished game shows the result and disables the board', async () => {
  api.createGame.mockResolvedValue(
    makeGame(9, { over: true, winner: 'white', score: { black: 0, white: 0 } }),
  )
  render(<App />)
  await startAi()
  expect(await screen.findByText(/white wins/i)).toBeTruthy()
  expect(screen.queryAllByLabelText(/^point /)).toHaveLength(0)
  expect(screen.getByRole('button', { name: /new game/i })).toBeTruthy()
})

test('leaving a game goes back to the home screen', async () => {
  api.createGame.mockResolvedValue(makeGame())
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByRole('button', { name: /leave game/i }))
  expect(card(/play the computer/i)).toBeTruthy()
  expect(window.location.search).toBe('')
})

// ------------------------------------------------- one computer, two people

test('two players on one computer: both colours play from the same board', async () => {
  const local = (overrides) =>
    makeGame(9, { mode: 'local', human: 'both', you: 'both', ...overrides })
  api.createGame.mockResolvedValue(local())
  const afterBlack = local({ to_play: 'white' })
  afterBlack.board[4][4] = 1
  api.playMove.mockResolvedValue(afterBlack)

  render(<App />)
  await userEvent.click(
    within(card(/two players, one computer/i)).getByRole('button', { name: /start local game/i }),
  )
  expect(api.createGame).toHaveBeenCalledWith(9, 'black', 'local')
  expect(await screen.findByText(/black to play/i)).toBeTruthy()

  await userEvent.click(screen.getByLabelText('point 4,4'))
  expect(await screen.findByText(/white to play/i)).toBeTruthy()
  // still clickable for the second player
  expect(screen.getByLabelText('point 2,2')).toBeTruthy()
})

// ---------------------------------------------------------------- online

test('creating an online game shows an invite link and remembers your seat', async () => {
  api.createGame.mockResolvedValue(
    makeGame(9, { mode: 'online', waiting: true, you: 'black', seat_token: 'secret1' }),
  )
  api.getGame.mockResolvedValue(
    makeGame(9, { mode: 'online', waiting: true, you: 'black' }),
  )
  render(<App pollMs={10_000} />)
  await userEvent.click(
    within(card(/play a friend online/i)).getByRole('button', { name: /create invite link/i }),
  )
  expect(api.createGame).toHaveBeenCalledWith(9, 'black', 'online')
  const link = await screen.findByLabelText(/invite link/i)
  expect(link.value).toMatch(/\?game=g1$/)
  expect(screen.getByText(/waiting for your friend/i)).toBeTruthy()
  expect(getSeat('g1')).toBe('secret1')
  expect(window.location.search).toBe('?game=g1')
  // nobody can move before the friend joins
  expect(screen.queryAllByLabelText(/^point /)).toHaveLength(0)
})

test('the waiting screen updates by itself when the friend joins', async () => {
  setSeat('g1', 'secret1')
  api.getGame.mockResolvedValueOnce(
    makeGame(9, { mode: 'online', waiting: true, you: 'black' }),
  )
  window.history.replaceState(null, '', '/?game=g1')
  render(<App pollMs={20} />)
  expect(await screen.findByText(/waiting for your friend/i)).toBeTruthy()

  api.getGame.mockResolvedValue(makeGame(9, { mode: 'online', waiting: false, you: 'black' }))
  expect(await screen.findByText(/your move \(black\)/i)).toBeTruthy()
  expect(api.getGame).toHaveBeenCalledWith('g1', 'secret1')
})

test('your friend\'s move shows up while you wait', async () => {
  setSeat('g1', 'secret1')
  const mine = makeGame(9, { mode: 'online', you: 'black', to_play: 'white' })
  mine.board[4][4] = 1
  api.getGame.mockResolvedValueOnce(mine)
  window.history.replaceState(null, '', '/?game=g1')
  render(<App pollMs={20} />)
  expect(await screen.findByText(/waiting for white to move/i)).toBeTruthy()

  const theirs = makeGame(9, { mode: 'online', you: 'black', to_play: 'black' })
  theirs.board[4][4] = 1
  theirs.board[2][2] = -1
  api.getGame.mockResolvedValue(theirs)
  expect(await screen.findByText(/your move \(black\)/i)).toBeTruthy()
  expect(screen.getAllByTestId('stone')).toHaveLength(2)
})

test('your own moves are sent with your seat token', async () => {
  setSeat('g1', 'secret1')
  api.getGame.mockResolvedValue(makeGame(9, { mode: 'online', you: 'black' }))
  api.playMove.mockResolvedValue(makeGame(9, { mode: 'online', you: 'black', to_play: 'white' }))
  window.history.replaceState(null, '', '/?game=g1')
  render(<App pollMs={10_000} />)
  await userEvent.click(await screen.findByLabelText('point 3,3'))
  expect(api.playMove).toHaveBeenCalledWith('g1', { row: 3, col: 3 }, 'secret1')
})

test('you cannot place stones while it is your friend\'s turn', async () => {
  setSeat('g1', 'secret1')
  api.getGame.mockResolvedValue(makeGame(9, { mode: 'online', you: 'black', to_play: 'white' }))
  window.history.replaceState(null, '', '/?game=g1')
  render(<App pollMs={10_000} />)
  await screen.findByText(/waiting for white to move/i)
  expect(screen.queryAllByLabelText(/^point /)).toHaveLength(0)
})

test('opening an invite link offers to join, and joining takes the free seat', async () => {
  api.getGame.mockResolvedValue(
    makeGame(9, { mode: 'online', human: 'black', you: null, waiting: true }),
  )
  api.joinGame.mockResolvedValue(
    makeGame(9, { mode: 'online', human: 'black', you: 'white', waiting: false, seat_token: 'secret2' }),
  )
  window.history.replaceState(null, '', '/?game=g1')
  render(<App pollMs={10_000} />)
  expect(await screen.findByText(/you have been invited/i)).toBeTruthy()
  expect(screen.queryAllByLabelText(/^point /)).toHaveLength(0)

  await userEvent.click(screen.getByRole('button', { name: /join as white/i }))
  expect(api.joinGame).toHaveBeenCalledWith('g1')
  await waitFor(() => expect(getSeat('g1')).toBe('secret2'))
  expect(await screen.findByText(/waiting for black to move/i)).toBeTruthy()
})

test('a full game opened without a seat is only watched', async () => {
  api.getGame.mockResolvedValue(makeGame(9, { mode: 'online', you: null, waiting: false }))
  window.history.replaceState(null, '', '/?game=g1')
  render(<App pollMs={10_000} />)
  expect(await screen.findByText(/you are watching/i)).toBeTruthy()
  expect(screen.queryAllByLabelText(/^point /)).toHaveLength(0)
  expect(screen.queryByRole('button', { name: /^pass$/i })).toBeNull()
})

test('a bad invite link shows the error on the home screen', async () => {
  api.getGame.mockRejectedValue(new Error('no such game'))
  window.history.replaceState(null, '', '/?game=nope')
  render(<App />)
  expect((await screen.findByRole('alert')).textContent).toMatch(/no such game/)
  expect(card(/play the computer/i)).toBeTruthy()
  expect(window.location.search).toBe('')
})

test('a refresh brings back a game against the computer', async () => {
  api.getGame.mockResolvedValue(makeGame())
  window.history.replaceState(null, '', '/?game=g1')
  render(<App />)
  expect(await screen.findByText(/your move \(black\)/i)).toBeTruthy()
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
  await userEvent.click(within(card(/play the computer/i)).getByRole('button', { name: /start game/i }))
  expect(await screen.findByText(/\+7\.7/)).toBeTruthy()
  expect(await screen.findByText(/rating 1208/i)).toBeTruthy()
})

test('a finished guest game suggests logging in', async () => {
  api.createGame.mockResolvedValue(makeGame(9, { over: true, winner: 'white' }))
  render(<App />)
  await userEvent.click(within(card(/play the computer/i)).getByRole('button', { name: /start game/i }))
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
