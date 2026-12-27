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

// A board with one more stone on it, and whatever it captured taken off.
export function playOn(board, point, colour) {
  const next = board.map((row) => [...row])
  next[point[0]][point[1]] = colour
  for (const [r, c] of around(next.length, point)) {
    if (next[r][c] === -colour) removeIfDead(next, [r, c])
  }
  return next
}

// The same, for a live game, which only lists where each stone went.
export function liveFrames(size, moves) {
  const grid = Array.from({ length: size }, () => Array(size).fill(0))
  const frames = [{ board: grid, last: null, captures: { black: 0, white: 0 } }]
  moves.forEach((point, number) => {
    const before = frames.at(-1)
    const board = before.board.map((row) => [...row])
    const colour = number % 2 === 0 ? 1 : -1
    let taken = 0
    if (point) {
      board[point[0]][point[1]] = colour
      for (const next of around(size, point)) {
        if (board[next[0]][next[1]] === -colour) taken += removeIfDead(board, next)
      }
    }
    const who = colour === 1 ? 'black' : 'white'
    frames.push({
      board,
      last: point ? { row: point[0], col: point[1] } : null,
      captures: { ...before.captures, [who]: before.captures[who] + taken },
    })
  })
  return frames
}

const around = (size, [r, c]) =>
  [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < size && b < size)

// Take the group at `start` off the board if it has no empty point beside it.
function removeIfDead(board, start) {
  const colour = board[start[0]][start[1]]
  const group = [start]
  const seen = new Set([start.join()])
  for (let i = 0; i < group.length; i += 1) {
    for (const [r, c] of around(board.length, group[i])) {
      if (board[r][c] === 0) return 0
      if (board[r][c] === colour && !seen.has(`${r},${c}`)) {
        seen.add(`${r},${c}`)
        group.push([r, c])
      }
    }
  }
  for (const [r, c] of group) board[r][c] = 0
  return group.length
}
