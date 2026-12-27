// Shusaku as a complete record: his life, his matches, his opponents and every game.
import { useEffect, useMemo, useRef, useState } from 'react'
import { GameLink } from './GameLink.jsx'
import { allGames, matches, opponents, tally } from './record.js'
import { LIFE } from './life.js'
import { CHAPTERS } from '../stories.js'

const chapter = CHAPTERS.find((each) => each.id === 'shusaku')
export const VIEWS = [['life', 'Life'], ['matches', 'Matches and castle games'], ['opponents', 'Opponents'], ['games', 'All games']]
const WORDS = { won: 'Won', lost: 'Lost', drawn: 'Jigo', open: 'No result' }
const score = (game) => (game.outcome === 'won' || game.outcome === 'lost' ? game.result.slice(2) : '')
const by = (text) => (text === 'R' ? 'by resignation' : /^[\d.]+$/.test(text) ? `by ${text}` : '')

// The games are only fetched once the reader gets to him.
export function useShusaku(wanted) {
  const [games, setGames] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (wanted && !games) allGames().then(setGames).catch(() => setFailed(true))
  }, [wanted, games])
  return { games, failed }
}

// The portrait, with its one stray stone painted out by the clean paper above it.
function Portrait() {
  const canvas = useRef(null)
  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      const [x, y] = [img.width / 895, img.height / 1120]
      Object.assign(canvas.current, { width: img.width, height: img.height })
      const g = canvas.current.getContext('2d')
      g.drawImage(img, 0, 0)
      g.drawImage(img, 90 * x, 690 * y, 145 * x, 105 * y, 90 * x, 815 * y, 145 * x, 105 * y)
    }
    img.src = `${import.meta.env.BASE_URL}art/gennan.webp`
  }, [])
  return <canvas ref={canvas} role="img" aria-label="Gennan Inseki in profile, his ear turning red" />
}

// Dates checked against the CWI collection of his games; the story itself follows Power’s book.
const FACTS = [
  ['1829', 'Born Kuwahara Torajiro on Innoshima'],
  ['1846', 'Plays the “ear-reddening” game against Gennan'],
  ['1848', 'Takes the name Honinbo Shusaku'],
  ['1862', 'Dies on 3 September, aged 33'],
]

function Life({ games, onOpen, onFilter }) {
  const body = useRef(null)
  return (
    <div className="card sheet">
      <div className="entry-body">
        <aside className="rail">
          <h4>Key facts</h4>
          <dl>{FACTS.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
          <h4>In this article</h4>
          <ul>
            {LIFE.map((part, at) => (
              <li key={part.title}><button type="button" onClick={() => body.current.children[at].scrollIntoView({ behavior: 'smooth', block: 'start' })}>{part.title}</button></li>
            ))}
          </ul>
        </aside>
        <div className="prose" ref={body}>
          {LIFE.map((part) => {
            const total = games?.filter((game) => game.year >= part.from && game.year <= part.to).length
            return (
              <section key={part.title} className="part">
                <p className="eyebrow">{part.years}</p>
                <h3>{part.title}</h3>
                {part.portrait && <figure><Portrait /><figcaption>Gennan Inseki, imagined (AI-generated picture)</figcaption></figure>}
                {part.blocks.map((block) => (typeof block === 'string'
                  ? <p key={block}>{block}</p>
                  : <GameLink key={block.record} featured={block} onOpen={onOpen} />))}
                {total > 0 && (
                  <button className="link" onClick={() => onFilter({ from: part.from, to: part.to })}>
                    All {total} games from {part.from === part.to ? part.from : `${part.from} to ${part.to}`} ›
                  </button>
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// One square a game, in the order they were played.
function Strip({ games, onOpen, label }) {
  return (
    <ol className="strip">
      {games.map((game, at) => (
        <li key={game.id}>
          <button data-outcome={game.outcome} title={`${game.date}: ${WORDS[game.outcome]} ${by(score(game))} against ${game.opponent}`} onClick={() => onOpen(game, games)}>
            <b>{label ? label(game, at) : at + 1}</b><span>{game.outcome === 'won' ? 'W' : game.outcome === 'lost' ? 'L' : game.outcome === 'drawn' ? 'J' : '–'}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

function Matches({ games, onOpen, onFilter }) {
  const castle = games.filter((game) => game.castle)
  const won = tally(castle)
  return (
    <>
      <section className="card block">
        <h3>Castle games: <span data-outcome="won">{won.won} won</span>, <span data-outcome="lost">{won.lost} lost</span></h3>
        <p>Played before the shogun for the honour of the house.</p>
        <Strip games={castle} onOpen={onOpen} label={(game) => `’${String(game.year).slice(2)}`} />
        <button className="link" onClick={() => onFilter({ kind: 'castle' })}>See them as a list ›</button>
        </section>
      {matches(games).map((match) => (
        <section key={match.opponent} className="card block">
          <p className="eyebrow">{match.year}</p>
          <h3>{match.event.replace(' match', ' match with')} {match.opponent}</h3>
          <p>{match.total} games on record: <b data-outcome="won">{match.won} won</b>, <b data-outcome="lost">{match.lost} lost</b>{match.drawn > 0 && `, ${match.drawn} jigo`}{match.open > 0 && `, ${match.open} without a result`}.</p>
          <Strip games={match.games} onOpen={onOpen} />
        </section>
      ))}
    </>
  )
}

function Opponents({ games, onFilter }) {
  const list = useMemo(() => opponents(games), [games])
  const [all, setAll] = useState(false)
  return (
    <section className="card block">
      <h3>{list.length} opponents</h3>
      <table>
        <thead><tr><th>Opponent</th><th>Years</th><th>Games</th><th>Won</th><th>Lost</th><th>Jigo</th><th className="wide">Balance</th></tr></thead>
        <tbody>{(all ? list : list.slice(0, 20)).map((each) => (
          <tr key={each.name} tabIndex="0" onClick={() => onFilter({ opponent: each.name })} onKeyDown={(event) => event.key === 'Enter' && onFilter({ opponent: each.name })}>
            <td>{each.name}</td><td>{each.from === each.to ? each.from : `${each.from}–${String(each.to).slice(2)}`}</td><td>{each.total}</td><td data-outcome="won">{each.won}</td><td data-outcome="lost">{each.lost}</td><td>{each.drawn}</td>
            <td className="wide"><span className="balance">{['won', 'drawn', 'lost'].map((kind) => <i key={kind} data-outcome={kind} style={{ flexGrow: each[kind] }} />)}</span></td>
          </tr>
        ))}</tbody>
      </table>
      {!all && list.length > 20 && <button className="secondary" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </section>
  )
}

function Games({ games, filter, setFilter, onOpen }) {
  const [shown, setShown] = useState(50)
  const years = [...new Set(games.map((game) => game.year).filter(Boolean))].sort()
  const names = opponents(games)
  const list = games.filter((game) =>
    (!filter.year || game.year === Number(filter.year)) && (!filter.from || (game.year >= filter.from && game.year <= filter.to)) && (!filter.opponent || game.opponent === filter.opponent) &&
    (!filter.kind || game[filter.kind]) && (!filter.outcome || game.outcome === filter.outcome) && (!filter.colour || game.black_ === (filter.colour === 'black')))
  const choose = (key, label, options) => (
    <label>{label}
      <select value={filter[key] ?? ''} onChange={(event) => { setShown(50); setFilter({ ...filter, from: '', to: '', [key]: event.target.value }) }}>
        <option value="">All</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  )
  const count = tally(list)
  return (
    <section className="card block">
      <div className="filters">
        {choose('year', 'Year', years.map((year) => [String(year), year]))}
        {choose('opponent', 'Opponent', names.map((each) => [each.name, `${each.name} (${each.total})`]))}
        {choose('colour', 'His colour', [['black', 'Black'], ['white', 'White']])}
        {choose('outcome', 'Result', Object.entries(WORDS))}
        {choose('kind', 'Kind', [['castle', 'Castle games'], ['match', 'Matches']])}
        {Object.values(filter).some(Boolean) && <button className="link" onClick={() => setFilter({})}>Clear</button>}
      </div>
      <p className="hint" role="status">{count.total} games{filter.from && ` from ${filter.from}${filter.to > filter.from ? ` to ${filter.to}` : ''}`}: {count.won} won, {count.lost} lost, {count.drawn} jigo, {count.open} without a result</p>
      <table>
        <thead><tr><th>Date</th><th>Opponent</th><th className="wide">Colour</th><th>Result</th><th className="wide">Moves</th><th className="wide">Event</th></tr></thead>
        <tbody>{list.slice(0, shown).map((game) => (
          <tr key={game.id} tabIndex="0" onClick={() => onOpen(game, list)} onKeyDown={(event) => event.key === 'Enter' && onOpen(game, list)}>
            <td>{game.date.slice(0, 10)}</td><td>{game.opponent}{game.team && ' (team game)'}</td><td className="wide">{game.black_ ? 'Black' : 'White'}</td><td data-outcome={game.outcome}>{WORDS[game.outcome]} {by(score(game))}</td><td className="wide">{game.moves}</td><td className="wide">{game.event}</td>
          </tr>
        ))}</tbody>
      </table>
      {list.length > shown && <button className="secondary" onClick={() => setShown(shown + 100)}>Show more ({list.length - shown} left)</button>}
    </section>
  )
}

export default function Shusaku({ data, view, setView, filter, setFilter, onOpen }) {
  const { games, failed } = data
  const all = games && tally(games.filter((game) => !game.team))
  const castle = games && tally(games.filter((game) => game.castle))
  const filtered = (next) => { setFilter(next); setView('games'); window.scrollTo(0, 0) }
  const openGame = (game, list) => onOpen({ library: game.id, list })
  return (
    <article className="about chapter entry" lang="en">
      <header className="card opening">
        <p className="eyebrow">Japan under the shoguns · 1829 to 1862</p>
        <h2>Honinbo Shusaku <span lang="ja">本因坊秀策</span></h2>
        <p className="lead">Still counted among the greatest players who ever lived.</p>
        <div className="figures-slot">{all && (
          <dl className="figures-row">
            {[[all.total, 'games'], [<><span data-outcome="won">{all.won}</span>–<span data-outcome="lost">{all.lost}</span></>, 'won and lost'], [`${castle.won}–${castle.lost}`, 'in castle games']].map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        )}</div>
        <nav className="views" aria-label="Sections">
          {VIEWS.map(([id, label]) => <button key={id} aria-current={view === id ? 'true' : undefined} onClick={() => setView(id)}>{label}</button>)}
        </nav>
      </header>
      {view === 'life' && <Life games={games} onOpen={onOpen} onFilter={filtered} />}
      {view !== 'life' && !games && <section className="card block"><p>{failed ? 'The game library is not available.' : 'Loading the games…'}</p></section>}
      {games && view === 'matches' && <Matches games={games} onOpen={openGame} onFilter={filtered} />}
      {games && view === 'opponents' && <Opponents games={games} onFilter={filtered} />}
      {games && view === 'games' && <Games games={games} filter={filter} setFilter={setFilter} onOpen={openGame} />}
      {all && <p className="hint footnote">{chapter.source}. Counted from this site’s records, including {all.drawn} jigo and {all.open} games with no result; the book gives 228 won, 109 lost and 11 drawn.</p>}
    </article>
  )
}
