import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import App from './App.jsx'
import * as api from './api.js'
import { getSeat, setSeat } from './seats.js'
import { getToken, setToken } from './session.js'

vi.mock('./api.js', () => ({
  getActivePlayers: vi.fn(),
  createGame: vi.fn(),
  getGame: vi.fn(),
  joinGame: vi.fn(),
  playMove: vi.fn(),
  register: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
  getLeaderboard: vi.fn(),
  getProfile: vi.fn(),
  changeBio: vi.fn(),
  findPlayers: vi.fn(),
  resignGame: vi.fn(),
  getMyReplay: vi.fn(),
  getPuzzles: vi.fn(),
  getNews: vi.fn(),
  getRecords: vi.fn(),
  getRecord: vi.fn(),
  changePassword: vi.fn(),
  getSessions: vi.fn(),
  endOtherSessions: vi.fn(),
  deleteAccount: vi.fn(),
  getMyGames: vi.fn(),
  getGameReplay: vi.fn(),
  getAnalysisStatus: vi.fn(),
  changeAvatar: vi.fn(),
  getOpponent: vi.fn(),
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

// Pick a way to play on the home screen, then work inside the panel that opens.
const choose = (name) => userEvent.click(screen.getByRole('button', { name }))
const panel = () => within(screen.getByRole('region', { name: /new game/i }))
const atHome = () => screen.getByRole('button', { name: /play the computer/i })
const startAi = async () => {
  await choose(/play the computer/i)
  await userEvent.click(panel().getByRole('button', { name: /start game/i }))
}

const showsProfile = () => {
  api.getProfile.mockResolvedValue({ username: 'alice', joined: '2026-01-05', played: 0, wins: 0, sizes: [], recent: [], bio: '' })
  api.getMyGames.mockResolvedValue([])
}

beforeEach(() => {
  vi.resetAllMocks()
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})

// ----------------------------------------------------------- home screen

test('the home screen offers three ways to play', () => {
  render(<App />)
  for (const name of [/two players, one computer/i, /play a friend online/i, /play the computer/i]) {
    expect(screen.getByRole('button', { name })).toBeTruthy()
  }
})

// ------------------------------------------------------- against the AI

test('starting a game against the computer asks for the chosen size and colour', async () => {
  api.createGame.mockResolvedValue(makeGame(13))
  render(<App />)
  await choose(/play the computer/i)
  const ai = panel()
  await userEvent.click(ai.getByRole('radio', { name: /13/ }))
  await userEvent.click(ai.getByRole('button', { name: /start game/i }))
  expect(api.createGame).toHaveBeenCalledWith(13, 'black', 'ai', expect.anything())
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

test('the logo leaves a game and goes back to the home screen', async () => {
  api.createGame.mockResolvedValue(makeGame())
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByRole('button', { name: 'weiqi_zero home' }))
  expect(atHome()).toBeTruthy()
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
  await choose(/two players, one computer/i)
  await userEvent.click(
    panel().getByRole('button', { name: /start local game/i }),
  )
  expect(api.createGame).toHaveBeenCalledWith(9, 'black', 'local', expect.anything())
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
  await choose(/play a friend online/i)
  await userEvent.click(
    panel().getByRole('button', { name: /create invite link/i }),
  )
  expect(api.createGame).toHaveBeenCalledWith(9, 'black', 'online', expect.anything())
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
  expect(atHome()).toBeTruthy()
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

// Signing in starts from the guest's profile page.
async function openAuth() {
  await userEvent.click(screen.getByRole('button', { name: 'Profile' }))
  await userEvent.click(await screen.findByRole('button', { name: 'I already have an account' }))
}

async function logIn(name = 'alice', password = 'long enough pw') {
  await openAuth()
  await userEvent.type(screen.getByLabelText(/username/i), name)
  await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: /^log in$/i }))
}

test('guests sign in through the profile button, with no separate log in button', async () => {
  render(<App />)
  expect(screen.queryByRole('button', { name: /log in/i })).toBeNull()
  await openAuth()
  expect(screen.getByLabelText('Password')).toBeTruthy()
})

test('logging in shows the name and rating and keeps the token', async () => {
  api.login.mockResolvedValue({ ...account(), token: 'tok123' })
  render(<App />)
  await logIn()
  expect(api.login).toHaveBeenCalledWith('alice', 'long enough pw')
  expect(await screen.findByText(/alice/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'View profile' })).toBeTruthy()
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
  showsProfile()
  render(<App />)
  await openAuth()
  await userEvent.click(screen.getByRole('button', { name: /create an account/i }))
  await userEvent.type(screen.getByLabelText(/username/i), 'newbie')
  await userEvent.type(screen.getByLabelText('Password'), 'long enough pw')
  await userEvent.type(screen.getByLabelText('Repeat password'), 'long enough pw')
  await userEvent.click(screen.getByRole('button', { name: /^register$/i }))
  expect(api.register).toHaveBeenCalledWith('newbie', 'long enough pw')
  // a new account lands on its own profile
  await waitFor(() => expect(api.getProfile).toHaveBeenCalledWith('newbie'))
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
  expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy()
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
  showsProfile()
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'View profile' }))
  await userEvent.click(await screen.findByRole('button', { name: /log out/i }))
  expect(api.logout).toHaveBeenCalled()
  expect(getToken()).toBeNull()
  expect(await screen.findByRole('button', { name: 'Profile' })).toBeTruthy()
})

test('ranked play is shown as coming soon, and search finds players', async () => {
  api.findPlayers.mockResolvedValue(['zed'])
  api.getProfile.mockResolvedValue({
    username: 'zed', joined: '2026-01-05', played: 3, wins: 2, sizes: [{ size: 9, played: 3, wins: 2 }],
  })
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: /ranked/i }))
  expect(screen.getByText('Coming soon')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  await userEvent.type(screen.getByRole('searchbox', { name: 'Username' }), 'ze')
  await userEvent.click(await screen.findByRole('button', { name: 'zed' }))
  expect(await screen.findByRole('heading', { name: 'zed' })).toBeTruthy()
  expect(screen.getByText('2 won of 3')).toBeTruthy()
  expect(api.getProfile).toHaveBeenCalledWith('zed')
})

test('settings are remembered and applied to the page', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
  await userEvent.click(screen.getByRole('switch', { name: 'Board coordinates' }))
  expect(document.documentElement.dataset.coordinates).toBe('off')
  expect(window.localStorage.getItem('weiqi_settings')).toContain('"coordinates":false')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('the stone switch turns dark mode on and remembers it', async () => {
  render(<App />)
  const theme = screen.getByRole('switch', { name: 'Dark mode' })
  await userEvent.click(theme)
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(window.localStorage.getItem('weiqi_settings')).toContain('"theme":"dark"')
  await userEvent.click(theme)
  expect(document.documentElement.dataset.theme).toBe('light')
})

test('the account page changes the password and can delete the account', async () => {
  setToken('tok')
  api.getMe.mockResolvedValue(account())
  api.getSessions.mockResolvedValue([{ signed_in_at: '2026-12-01T10:00:00Z', current: true }])
  api.getMyGames.mockResolvedValue([])
  api.changePassword.mockResolvedValue(null)
  api.deleteAccount.mockResolvedValue(null)
  showsProfile()
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'View profile' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Account and security' }))

  expect(screen.queryByText('Recent games against the computer')).toBeNull()
  expect(screen.queryByLabelText('Current password')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sign out everywhere else' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
  await userEvent.type(screen.getByLabelText('Current password'), 'old password!')
  await userEvent.type(screen.getByLabelText('New password'), 'new password!')
  await userEvent.type(screen.getByLabelText('Repeat new password'), 'new password!')
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect(api.changePassword).toHaveBeenCalledWith('old password!', 'new password!')
  expect(await screen.findByText('Password changed. Other devices have been signed out.')).toBeTruthy()
  expect(screen.queryByLabelText('Current password')).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'Delete account…' }))
  await userEvent.type(screen.getByLabelText('Enter your password to confirm'), 'new password!')
  await userEvent.click(screen.getByRole('button', { name: 'Delete for good' }))
  expect(api.deleteAccount).toHaveBeenCalledWith('new password!')
  expect(getToken()).toBeNull()
  expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy()
})

test('the Play screen starts a game from its panel', async () => {
  api.createGame.mockResolvedValue(makeGame(9, { mode: 'local', human: 'both', you: 'both' }))
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Play' }))
  await userEvent.click(screen.getByRole('tab', { name: /one computer/i }))
  await userEvent.click(screen.getByRole('button', { name: /start local game/i }))
  expect(api.createGame).toHaveBeenCalledWith(9, 'black', 'local', expect.anything())
})

test('a theme picked in Settings keeps its colours in light and dark', async () => {
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Cherry blossom' }))
  await userEvent.click(screen.getByRole('button', { name: 'Done' }))
  const { dataset } = document.documentElement
  const theme = screen.getByRole('switch', { name: 'Dark mode' })
  expect([dataset.palette, dataset.theme]).toEqual(['blossom', 'light'])
  await userEvent.click(theme)
  expect([dataset.palette, dataset.theme]).toEqual(['blossom', 'dark'])
})

test('sound is changed in Settings, not from the side menu', () => {
  render(<App />)
  expect(screen.queryByRole('button', { name: /mute/i })).toBeNull()
})

test('the home screen lists news headlines that open on their own sites', async () => {
  api.getNews.mockResolvedValue([
    { title: 'Cup final', link: 'https://example.org/cup', source: 'EGF', date: '2026-12-01' },
  ])
  render(<App />)
  const link = await screen.findByRole('link', { name: 'Cup final' })
  expect(link.getAttribute('target')).toBe('_blank')
})

test('an unfinished game can be resumed after leaving, and the score shown', async () => {
  const side = { stones: 0, territory: 0, captures: 0, total: 0 }
  const game = makeGame(9, {
    detail: { black: side, white: side }, komi: 7.5, scoring: 'chinese',
    territory: Array.from({ length: 9 }, () => Array(9).fill(0)),
  })
  api.createGame.mockResolvedValue(game)
  api.getGame.mockResolvedValue(game)
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByRole('button', { name: 'Show score' }))
  expect(screen.getByText('Komi')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'weiqi_zero home' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Resume game' }))
  expect(await screen.findByRole('button', { name: 'Resign' })).toBeTruthy()
})

test('a guest can open a profile page that invites them to sign up', async () => {
  render(<App />)
  await userEvent.click(screen.getAllByRole('button', { name: 'Profile' })[0])
  expect(await screen.findByRole('heading', { name: 'Guest' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Create an account' }))
  expect(screen.getByRole('button', { name: 'Register' })).toBeTruthy()
})

test('an answer that arrives after you left the game does not pull you back into it', async () => {
  api.createGame.mockResolvedValue(makeGame(9, { mode: 'local', you: 'both', human: 'both' }))
  let answer
  api.playMove.mockReturnValue(new Promise((done) => (answer = done)))
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByLabelText('point 4,4'))
  await userEvent.click(screen.getByRole('button', { name: 'weiqi_zero home' }))
  await act(async () => answer(makeGame(9, { mode: 'local', you: 'both', human: 'both' })))
  expect(window.location.search).toBe('')
  expect(screen.getByRole('button', { name: 'Resume game' })).toBeTruthy()
})

test('a login the server no longer accepts is forgotten', async () => {
  setToken('old')
  api.getMe.mockResolvedValue({ username: 'alice', ratings: {} })
  render(<App />)
  expect((await screen.findAllByRole('button', { name: 'View profile' })).length).toBeGreaterThan(0)
  await act(async () => window.dispatchEvent(new Event('weiqi:signed-out')))
  expect(screen.queryByRole('button', { name: 'View profile' })).toBeNull()
})

test('a shared replay link opens the game, ready to download', async () => {
  window.history.replaceState(null, '', '/?replay=g9')
  api.getGameReplay.mockResolvedValue({
    id: 'g9', size: 9, black: 'Black', white: 'White', result: 'W+R', date: '2026-12-23', event: '',
    black_setup: [], white_setup: [], moves: [],
  })
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Download SGF' })).toBeTruthy()
  expect(api.getGameReplay).toHaveBeenCalledWith('g9')
  expect(screen.getByRole('button', { name: 'Copy link' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: '← All games' }))
  expect(window.location.search).toBe('')
})

test('New game after a finished game goes back to choosing a game, not home', async () => {
  const over = makeGame(9, { mode: 'local', you: 'both', human: 'both', over: true, resigned: 'black', winner: 'white' })
  api.createGame.mockResolvedValue(over)
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByRole('button', { name: 'New game' }))
  expect(screen.getByRole('region', { name: /new game/i })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Replay game' })).toBeNull()
})

test('Play in the menu starts afresh once a game is over', async () => {
  const over = makeGame(9, { over: true, resigned: 'black', winner: 'white' })
  api.createGame.mockResolvedValue(over)
  render(<App />)
  await startAi()
  await screen.findByRole('button', { name: 'Replay game' })
  await userEvent.click(screen.getByRole('button', { name: 'Play' }))
  expect(screen.getByRole('region', { name: /new game/i })).toBeTruthy()
})

test('closing the replay of a game you just played returns to it', async () => {
  const over = makeGame(9, { over: true, resigned: 'black', winner: 'white' })
  api.createGame.mockResolvedValue(over)
  api.getGameReplay.mockResolvedValue({
    id: 'g1', size: 9, black: 'Black', white: 'White', result: 'W+R', date: '', event: '',
    black_setup: [], white_setup: [], moves: [],
  })
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByRole('button', { name: 'Replay game' }))
  await userEvent.click(await screen.findByRole('button', { name: '← Back to the game' }))
  expect(screen.getByRole('button', { name: 'Replay game' })).toBeTruthy()
})

// --------------------------------------------------- one game at a time

const leaveAGame = async (game) => {
  api.createGame.mockResolvedValue(game)
  api.getGame.mockResolvedValue(game)
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByRole('button', { name: 'weiqi_zero home' }))
}

test('a play button on the home screen returns you to the game you are in', async () => {
  await leaveAGame(makeGame())
  await choose(/play a friend online/i)
  expect(await screen.findByRole('button', { name: 'Resign' })).toBeTruthy()
  expect(screen.queryByRole('region', { name: /new game/i })).toBeNull()
  expect(api.createGame).toHaveBeenCalledTimes(1)
})

test('Play in the menu returns you to the game you are in', async () => {
  await leaveAGame(makeGame())
  await userEvent.click(screen.getByRole('button', { name: 'Play' }))
  expect(await screen.findByRole('button', { name: 'Resign' })).toBeTruthy()
})

test('Play offers a new game if the old one finished or vanished meanwhile', async () => {
  await leaveAGame(makeGame())
  api.getGame.mockResolvedValue(makeGame(9, { over: true, resigned: 'white', winner: 'black' }))
  await userEvent.click(screen.getByRole('button', { name: 'Play' }))
  expect(await screen.findByRole('region', { name: /new game/i })).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'weiqi_zero home' }))
  window.localStorage.setItem('weiqi_current', 'gone')
  api.getGame.mockRejectedValue(Object.assign(new Error('game not found'), { status: 404 }))
  await choose(/play the computer/i)
  expect(await screen.findByRole('region', { name: /new game/i })).toBeTruthy()
})

test('an invite nobody has accepted can be cancelled to start something else', async () => {
  const waiting = makeGame(9, { mode: 'online', waiting: true, seat_token: 'tok' })
  api.createGame.mockResolvedValue(waiting)
  render(<App />)
  await choose(/play a friend online/i)
  await userEvent.click(panel().getByRole('button', { name: /create invite link/i }))
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel invite' }))
  expect(screen.getByRole('region', { name: /new game/i })).toBeTruthy()
  expect(window.localStorage.getItem('weiqi_current')).toBeNull()
  expect(window.location.search).toBe('')
})

test('nothing flickers while the computer thinks: only the turn highlight moves', async () => {
  api.createGame.mockResolvedValue(makeGame())
  api.playMove.mockReturnValue(new Promise(() => {}))
  render(<App />)
  await startAi()
  await userEvent.click(await screen.findByLabelText('point 4,4'))
  expect(screen.queryByText('Thinking')).toBeNull()
  for (const name of ['Pass', 'Resign']) expect(screen.getByRole('button', { name }).disabled).toBe(false)
  expect(document.querySelector('.player.active').textContent).toContain('weiqi_zero AI')
  await userEvent.click(screen.getByRole('button', { name: 'Pass' }))
  expect(api.playMove).toHaveBeenCalledTimes(1)
})

test('you can choose a kitten on your profile, and go back to your initial', async () => {
  setToken('tok')
  api.getMe.mockResolvedValue(account({ avatar: 0 }))
  api.changeAvatar.mockResolvedValue(null)
  showsProfile()
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'View profile' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Change picture' }))
  await userEvent.click(screen.getByRole('button', { name: 'Kitten 4' }))
  expect(api.changeAvatar).toHaveBeenCalledWith(4)
  // the profile and the sidebar both show it
  await waitFor(() => expect(document.querySelectorAll('img[src$="kitten_4.webp"]').length).toBeGreaterThan(1))
  await userEvent.click(screen.getByRole('button', { name: 'Change picture' }))
  await userEvent.click(screen.getByRole('button', { name: 'Use my initial' }))
  expect(api.changeAvatar).toHaveBeenLastCalledWith(0)
  await waitFor(() => expect(document.querySelector('img[src*="kitten_"]')).toBeNull())
})

test('with KataGo on the server, every size has levels and it is named in the game', async () => {
  api.getOpponent.mockResolvedValue({ name: 'KataGo', level_sizes: [9, 13, 19] })
  api.createGame.mockResolvedValue(makeGame(19, { mode: 'ai' }))
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: 'Play the computer' }))
  await userEvent.click(screen.getByRole('radio', { name: /19/ }))
  await userEvent.click(await screen.findByRole('radio', { name: 'Hard' }))
  await userEvent.click(screen.getByRole('button', { name: 'Start game' }))
  expect(api.createGame.mock.calls[0][3]).toMatchObject({ level: 'hard' })
  expect(await screen.findByText('KataGo')).toBeTruthy()
})
