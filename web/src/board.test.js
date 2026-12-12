import { starPoints, statusText } from './board.js'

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
