import { afterMove, canPlay, columnLabel, inviteUrl, starPoints, statusText } from './board.js'

const game = (extra = {}) => ({
  human: 'black',
  to_play: 'black',
  over: false,
  winner: null,
  score: { black: 0, white: 0 },
  ...extra,
})

test('9x9 has five star points including the centre', () => {
  const points = starPoints(9)
  expect(points).toHaveLength(5)
  expect(points).toContainEqual([4, 4])
})

test('13x13 has five star points', () => {
  expect(starPoints(13)).toHaveLength(5)
})

test('19x19 has nine star points', () => {
  const points = starPoints(19)
  expect(points).toHaveLength(9)
  expect(points).toContainEqual([9, 9])
  expect(points).toContainEqual([3, 15])
})

test('status says whose move it is', () => {
  expect(statusText(game(), false)).toMatch(/your move/i)
})

test('status says the AI is thinking while waiting', () => {
  expect(statusText(game(), true)).toMatch(/thinking/i)
})

test('status names the winner and shows the score when the game is over', () => {
  const text = statusText(
    game({ over: true, winner: 'white', score: { black: 6, white: 3 } }),
    false,
  )
  expect(text).toMatch(/white wins/i)
  expect(text).toContain('6')
  expect(text).toContain('3')
})

test('status tells the human when they win', () => {
  const text = statusText(game({ over: true, winner: 'black' }), false)
  expect(text).toMatch(/you win/i)
})

test('status for two people sharing a screen names the side to play', () => {
  const text = statusText(game({ mode: 'local', you: 'both', human: 'both', to_play: 'white' }), false)
  expect(text).toMatch(/white to play/i)
})

test('status says when you are waiting for the friend to join or to move', () => {
  expect(statusText(game({ mode: 'online', you: 'black', waiting: true }), false)).toMatch(
    /waiting for your friend/i,
  )
  expect(
    statusText(game({ mode: 'online', you: 'black', to_play: 'white' }), false),
  ).toMatch(/waiting for white/i)
})

test('status for a watcher', () => {
  expect(statusText(game({ mode: 'online', you: null, to_play: 'white' }), false)).toMatch(
    /watching/i,
  )
})

test('only the player whose turn it is can place stones', () => {
  expect(canPlay(game({ you: 'black', to_play: 'black' }))).toBe(true)
  expect(canPlay(game({ you: 'black', to_play: 'white' }))).toBe(false)
  expect(canPlay(game({ you: 'both', to_play: 'white' }))).toBe(true)
  expect(canPlay(game({ you: null }))).toBe(false)
  expect(canPlay(game({ you: 'black', waiting: true }))).toBe(false)
  expect(canPlay(game({ you: 'black', over: true }))).toBe(false)
})

test('column labels skip the letter I like a real board', () => {
  expect(columnLabel(0)).toBe('A')
  expect(columnLabel(8)).toBe('J')
  expect(columnLabel(18)).toBe('T')
})

test('the invite link points back at this page with the game id', () => {
  const location = { origin: 'https://example.com', pathname: '/' }
  expect(inviteUrl('abc', location)).toBe('https://example.com/?game=abc')
})

test('a stone shown before the server answers already takes what it captures', () => {
  // White at the top left has one breath left, at (0, 1).
  const board = [
    [-1, 0, 0],
    [1, 0, 0],
    [0, 0, 0],
  ]
  expect(afterMove(board, 0, 1, 1)).toEqual([
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 0],
  ])
  expect(board[0][0]).toBe(-1) // the real board is left alone
})

test('a whole group goes, but a group with a breath stays', () => {
  const board = [
    [-1, -1, 0],
    [1, 1, 0],
    [0, 0, -1],
  ]
  expect(afterMove(board, 0, 2, 1)[0]).toEqual([0, 0, 1])
  expect(afterMove(board, 2, 0, 1)[0]).toEqual([-1, -1, 0])
})
