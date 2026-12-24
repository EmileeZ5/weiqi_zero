// Work out the board after each move of a replay. frames[n] is after move n.
export function replayFrames(replay) {
  const grid = Array.from({ length: replay.size }, () => Array(replay.size).fill(0))
  for (const [r, c] of replay.black_setup) grid[r][c] = 1
  for (const [r, c] of replay.white_setup) grid[r][c] = -1
  const frames = [{ board: grid, last: null, captures: { black: 0, white: 0 } }]
  for (const move of replay.moves) {
    const before = frames.at(-1)
    const board = before.board.map((row) => [...row])
    if (move.point) board[move.point[0]][move.point[1]] = move.color === 'black' ? 1 : -1
    for (const [r, c] of move.captured) board[r][c] = 0
    frames.push({
      board,
      last: move.point ? { row: move.point[0], col: move.point[1] } : null,
      captures: { ...before.captures, [move.color]: before.captures[move.color] + move.captured.length },
    })
  }
  return frames
}
