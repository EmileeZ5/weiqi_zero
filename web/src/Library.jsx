import { useEffect, useState } from 'react'
import ReplayViewer from './ReplayViewer.jsx'
import { getLibrary, getLibraryGame } from './api.js'
import { toTop } from './scroll.js'

const EMPTY = { player: '', opponent: '', event: '', since: '', until: '', newest: false }

// Only what was filled in is sent.
const filled = (filters) => Object.fromEntries(Object.entries(filters).filter(([, value]) => value))

// Every game on record, to search by who played, where and when. In English for now.
export default function Library({ initial = {} }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial })
  const [query, setQuery] = useState({ ...filled(initial), page: 1 })
  const [result, setResult] = useState(null)
  const [replay, setReplay] = useState(null)
  const [error, setError] = useState(null)
  useEffect(toTop, [replay, query.page])

  useEffect(() => {
    let current = true // a slow answer to an earlier search must not replace a later one
    setError(null)
    getLibrary(query)
      .then((found) => current && setResult(found))
      .catch((e) => current && setError(e.message))
    return () => {
      current = false
    }
  }, [query])

  const search = (event) => {
    event.preventDefault()
    setQuery({ ...filled(form), page: 1 })
  }

  const open = (id) => {
    setError(null)
    getLibraryGame(id).then(setReplay).catch((e) => setError(e.message))
  }

  if (replay) return <ReplayViewer replay={replay} onClose={() => setReplay(null)} closeLabel="← Back to results" />

  const field = (name, label, type = 'text') => (
    <label className={`find-${name}`}>
      {label}
      <input type={type} value={form[name]} maxLength={60} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
    </label>
  )
  const none = result && result.total === 0

  return (
    <section className="card game-library" lang="en">
      <h2>Game library</h2>
      <form onSubmit={search}>
        {field('player', 'Player')}
        {field('opponent', 'Opponent')}
        {field('event', 'Event')}
        {field('since', 'From year', 'number')}
        {field('until', 'To year', 'number')}
        <label className="newest">
          <input type="checkbox" checked={form.newest} onChange={(e) => setForm({ ...form, newest: e.target.checked })} />
          Newest first
        </label>
        <button type="submit">Search</button>
      </form>

      {error && <p role="alert" className="error">{error}</p>}
      {result && !none && <p className="hint" role="status">{result.total.toLocaleString('en')} {result.total === 1 ? 'game' : 'games'}</p>}
      {none && <p className="hint" role="status">No games match this search.</p>}

      {result && !none && (
        <table>
          <thead>
            <tr><th>Date</th><th>Black</th><th>White</th><th>Result</th><th>Moves</th><th>Event</th></tr>
          </thead>
          <tbody>
            {result.games.map((game) => (
              <tr key={game.id} onClick={() => open(game.id)}>
                <td>{game.date.slice(0, 10)}</td>
                <td>
                  <button className="link" aria-label={`${game.black} against ${game.white}, ${game.date}`}>{game.black}</button>
                </td>
                <td>{game.white}</td>
                <td>{game.result}</td>
                <td>{game.moves}</td>
                <td>{game.event}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {result && result.pages > 1 && (
        <div className="pager">
          <button className="secondary" disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>
            Previous page
          </button>
          <span>{query.page.toLocaleString('en')} of {result.pages.toLocaleString('en')}</span>
          <button className="secondary" disabled={query.page >= result.pages} onClick={() => setQuery({ ...query, page: query.page + 1 })}>
            Next page
          </button>
        </div>
      )}

      <p className="hint">
        Records from{' '}
        <a href="https://homepages.cwi.nl/~aeb/go/games/index.html" target="_blank" rel="noreferrer">Andries Brouwer’s archive</a>
      </p>
    </section>
  )
}
