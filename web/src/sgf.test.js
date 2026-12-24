import { gameToReplay, toSgf } from './sgf.js'

test('a game is written in SGF, the format other Go programs read', () => {
  const sgf = toSgf({
    size: 9, black: 'Ann [1d]', white: 'Bo\\', result: 'W+7.5', date: '2026-12-23', event: '',
    rules: 'japanese', komi: 6.5, black_setup: [[0, 1]], white_setup: [],
    moves: [{ color: 'black', point: [2, 6] }, { color: 'white', point: null }],
  })
  expect(sgf).toBe(
    '(;GM[1]FF[4]CA[UTF-8]AP[weiqi_zero]SZ[9]KM[6.5]RU[Japanese]PB[Ann [1d\\]]PW[Bo\\\\]RE[W+7.5]DT[2026-12-23]AB[ba];B[gc];W[])',
  )
})

test('a live game can be saved part way through', () => {
  const replay = gameToReplay({ size: 9, moves: [[4, 4], null], over: false, komi: 7.5, scoring: 'chinese' })
  expect(replay.result).toBe('')
  expect(replay.moves).toEqual([{ color: 'black', point: [4, 4] }, { color: 'white', point: null }])
})

test('a finished game records who won and by how much', () => {
  const side = (total) => ({ total })
  const over = { size: 9, moves: [], over: true, komi: 7.5, winner: 'white', detail: { black: side(1), white: side(1) } }
  expect(gameToReplay(over).result).toBe('W+7.5')
  expect(gameToReplay({ ...over, resigned: 'black' }).result).toBe('W+R')
  expect(gameToReplay({ ...over, resigned: 'black', timed_out: true }).result).toBe('W+T')
})
