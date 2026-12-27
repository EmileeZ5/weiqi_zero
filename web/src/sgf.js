// Saving a game: the SGF file other Go programs read, and a link that replays it.
const at = ([row, col]) => String.fromCharCode(97 + col) + String.fromCharCode(97 + row)
const escape = (text) => String(text).replace(/[\\\]]/g, '\\$&')

export function toSgf(replay) {
  const field = (key, value) => (value === undefined || value === null || value === '' ? '' : `${key}[${escape(value)}]`)
  const setup = (key, points) => (points?.length ? key + points.map((p) => `[${at(p)}]`).join('') : '')
  const root = [
    'GM[1]FF[4]CA[UTF-8]AP[weiqi_zero]',
    field('SZ', replay.size),
    field('KM', replay.komi),
    field('RU', replay.rules === '' ? '' : replay.rules === 'japanese' ? 'Japanese' : 'Chinese'),
    field('PB', replay.black),
    field('PW', replay.white),
    field('RE', replay.result),
    field('DT', replay.date),
    field('EV', replay.event),
    setup('AB', replay.black_setup),
    setup('AW', replay.white_setup),
  ].join('')
  const moves = replay.moves.map((m) => `;${m.color === 'black' ? 'B' : 'W'}[${m.point ? at(m.point) : ''}]`)
  return `(;${root}${moves.join('')})`
}

// The game on the board right now, in the shape of a replay.
export function gameToReplay(game, today = new Date()) {
  let result = ''
  if (game.over && game.drawn) result = 'Draw'
  else if (game.over && game.winner) {
    const by = game.resigned
      ? game.timed_out ? 'T' : 'R'
      : Math.abs(game.detail.black.total - game.detail.white.total - game.komi)
    result = `${game.winner[0].toUpperCase()}+${by}`
  }
  const two = (n) => String(n).padStart(2, '0')
  return {
    size: game.size,
    black: 'Black',
    white: 'White',
    result,
    date: `${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`,
    komi: game.komi,
    rules: game.scoring,
    moves: (game.moves ?? []).map((point, i) => ({ color: i % 2 === 0 ? 'black' : 'white', point })),
  }
}

export const replayUrl = (id, location = window.location) => `${location.origin}${location.pathname}?replay=${id}`

export const sgfName = (replay) => `${replay.black}-vs-${replay.white}-${replay.date}`.replace(/[^\p{L}\p{N}-]+/gu, '_')

export function downloadSgf(replay) {
  const name = sgfName(replay)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([toSgf(replay)], { type: 'application/x-go-sgf' }))
  link.download = `${name}.sgf`
  link.click()
  URL.revokeObjectURL(link.href)
}

// Records write dates in several ways; a list only needs the year.
export const yearOf = (date) => /^\d{4}/.exec(date ?? '')?.[0] ?? ''
