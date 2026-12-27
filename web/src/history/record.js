// Shusaku's games as the library holds them, and the figures counted from them.
import { getLibrary } from '../api.js'

const HIM = /(Honinbo|Yasuda|Kuwahara) Shusaku|& Shusaku/
const bare = (name) => name.replace(/(\s+(\d+[dp]|ama|[IVX]+))+$/, '')

export function readGame(game) {
  const black = game.black.includes('Shusaku')
  const team = `${game.black}${game.white}`.includes('&')
  const winner = /^([BW])\+/.exec(game.result)?.[1]
  const outcome = winner ? ((winner === 'B') === black ? 'won' : 'lost') : game.result === 'Jigo' ? 'drawn' : 'open'
  return {
    ...game, black_: black, team, outcome,
    year: Number(/18\d\d/.exec(game.date)?.[0]) || null,
    opponent: bare(black ? game.white : game.black),
    castle: game.event === 'Castle Game',
    match: /game match/.test(game.event),
  }
}

export async function allGames() {
  const first = await getLibrary({ player: 'Shusaku' })
  const rest = await Promise.all(Array.from({ length: first.pages - 1 }, (_, at) => getLibrary({ player: 'Shusaku', page: at + 2 })))
  return [first, ...rest].flatMap((page) => page.games).filter((game) => HIM.test(`${game.black} / ${game.white}`)).map(readGame)
}

export function tally(games) {
  const count = { total: games.length, won: 0, lost: 0, drawn: 0, open: 0 }
  for (const game of games) count[game.outcome] += 1
  return count
}

// Team games are listed but belong to nobody's record.
export function opponents(games) {
  const by = Map.groupBy(games.filter((game) => !game.team), (game) => game.opponent)
  return [...by].map(([name, list]) => {
    const years = list.map((game) => game.year).filter(Boolean)
    return { name, ...tally(list), from: Math.min(...years), to: Math.max(...years) }
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}

export function matches(games) {
  const by = Map.groupBy(games.filter((game) => game.match), (game) => `${game.event}|${game.opponent}`)
  return [...by.values()].map((list) => ({ opponent: list[0].opponent, event: list[0].event, year: list[0].year, games: list, ...tally(list) }))
    .sort((a, b) => a.year - b.year)
}
