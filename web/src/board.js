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

// Column letters as on a real board: A to T, skipping I.
export function columnLabel(index) {
  return 'ABCDEFGHJKLMNOPQRST'[index]
}

export const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1)

// The link a friend opens to join an online game.
export function inviteUrl(gameId, location = window.location) {
  return `${location.origin}${location.pathname}?game=${gameId}`
}

// Which colour this browser plays: 'black', 'white', 'both' (shared screen) or null (watching).
export function seatOf(game) {
  return game.you === undefined ? game.human : game.you
}

// Is it this browser's turn to place a stone?
export function canPlay(game) {
  if (game.over || game.waiting) return false
  const seat = seatOf(game)
  return seat === 'both' || seat === game.to_play
}

export function statusText(game, busy) {
  const seat = seatOf(game)
  if (game.over) {
    const result = game.winner === seat ? 'You win' : `${capitalise(game.winner)} wins`
    const { black, white } = game.score
    return `Game over. ${result}. Black ${black}, White ${white} (+${KOMI} komi for white).`
  }
  if (game.waiting) return 'Waiting for your friend to join…'
  if (busy) return 'AI is thinking…'
  if (seat === 'both') return `${capitalise(game.to_play)} to play.`
  if (seat === null) return `${capitalise(game.to_play)} to play (you are watching).`
  if (seat === game.to_play) return `Your move (${seat}).`
  return game.mode === 'online' ? `Waiting for ${game.to_play} to move…` : `Your move (${seat}).`
}
