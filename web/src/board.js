// Small helpers for drawing the board and describing the game.

const KOMI = 7.5

// The dark dots printed on a real board: corners (and the middle, plus the
// side midpoints on 19x19).
export function starPoints(size) {
  const edge = size <= 9 ? 2 : 3
  const far = size - 1 - edge
  const mid = (size - 1) / 2
  if (size >= 19) {
    const lines = [edge, mid, far]
    return lines.flatMap((r) => lines.map((c) => [r, c]))
  }
  return [
    [edge, edge],
    [edge, far],
    [far, edge],
    [far, far],
    [mid, mid],
  ]
}

const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1)

export function statusText(game, busy) {
  if (game.over) {
    const result = game.winner === game.human ? 'You win' : `${capitalise(game.winner)} wins`
    const { black, white } = game.score
    return `Game over. ${result}. Black ${black}, White ${white} (+${KOMI} komi for white).`
  }
  if (busy) return 'AI is thinking…'
  return `Your move (${game.human}).`
}
