// Small helpers for drawing the board and describing the game.
import { locale, t } from './i18n.js'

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
  const name = (colour) => t(capitalise(colour))
  if (game.over && game.drawn) return t('Game over. The players agreed a draw.')
  if (game.over && game.resigned) {
    if (game.timed_out) {
      return t('{colour} ran out of time. {winner} wins.', { colour: name(game.resigned), winner: name(game.winner) })
    }
    return t('{colour} resigned. {winner} wins.', { colour: name(game.resigned), winner: name(game.winner) })
  }
  if (game.over) {
    const result = game.winner === seat ? t('You win') : t('{colour} wins', { colour: name(game.winner) })
    const { black, white } = game.score
    return t('Game over. {result}. Black {black}, White {white} (+{komi} komi for white).', { result, black, white, komi: game.komi ?? KOMI })
  }
  if (game.waiting) return t('Waiting for your friend to join…')
  if (busy) return t('AI is thinking…')
  if (seat === 'both') return t('{colour} to play.', { colour: name(game.to_play) })
  if (seat === null) return t('{colour} to play (you are watching).', { colour: name(game.to_play) })
  const own = locale() === 'en' ? seat : name(seat)
  if (seat === game.to_play || game.mode !== 'online') return t('Your move ({colour}).', { colour: own })
  return t('Waiting for {colour} to move…', { colour: locale() === 'en' ? game.to_play : name(game.to_play) })
}

// The board as it will look once `colour` (1 or -1) plays at (row, col): the
// stone, minus any enemy groups it leaves without a breath. Only a preview, so
// it can be drawn at once; the server still decides what is legal.
export function afterMove(board, row, col, colour) {
  const next = board.map((line) => [...line])
  next[row][col] = colour
  const around = (r, c) =>
    [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => next[y]?.[x] !== undefined)
  for (const [r, c] of around(row, col)) {
    if (next[r][c] !== -colour) continue
    const group = new Map([[`${r},${c}`, [r, c]]])
    let breathes = false
    for (const [y, x] of group.values()) {
      for (const [ny, nx] of around(y, x)) {
        if (next[ny][nx] === 0) breathes = true
        else if (next[ny][nx] === -colour) group.set(`${ny},${nx}`, [ny, nx])
      }
    }
    if (!breathes) for (const [y, x] of group.values()) next[y][x] = 0
  }
  return next
}
