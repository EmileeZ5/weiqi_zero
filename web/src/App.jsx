import { useEffect, useState } from 'react'
import AuthPanel from './AuthPanel.jsx'
import Board from './Board.jsx'
import Leaderboard from './Leaderboard.jsx'
import * as api from './api.js'
import { statusText } from './board.js'
import { getToken, setToken } from './session.js'

export default function App() {
  const [view, setView] = useState('play') // 'play' | 'leaderboard' | 'account'
  const [user, setUser] = useState(null) // { username, ratings } or null for a guest

  const [size, setSize] = useState(9)
  const [color, setColor] = useState('black')
  const [game, setGame] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(null)

  // If we have a saved login, check it is still good.
  useEffect(() => {
    if (!getToken()) return
    api
      .getMe()
      .then(setUser)
      .catch((e) => {
        // Only forget the login if the server says it is invalid, not if it is down.
        if (e.status === 401) setToken(null)
      })
  }, [])

  const refreshUser = () => {
    api.getMe().then(setUser).catch(() => {})
  }

  async function authenticate(mode, username, password) {
    const data = await (mode === 'register' ? api.register : api.login)(username, password)
    setToken(data.token)
    setUser({ username: data.username, ratings: data.ratings })
    setView('play')
  }

  async function logOut() {
    try {
      await api.logout()
    } catch {
      // the token is dropped locally either way
    }
    setToken(null)
    setUser(null)
    setGame(null)
  }

  // Run a request that returns a game, show a busy state meanwhile, report errors.
  async function run(request) {
    setBusy(true)
    setError(null)
    try {
      const next = await request()
      setGame(next)
      if (next.over && next.rated) refreshUser()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  const start = () => run(() => api.createGame(size, color))

  function play(row, col) {
    if (busy) return
    setPending({ row, col })
    run(() => api.playMove(game.id, { row, col }))
  }

  function pass() {
    if (busy) return
    run(() => api.playMove(game.id, { is_pass: true }))
  }

  const nav = (name, label) => (
    <button
      className={view === name ? 'tab active' : 'tab'}
      onClick={() => setView(name)}
    >
      {label}
    </button>
  )

  return (
    <main className="page">
      <header className="top">
        <h1>weiqi_zero</h1>
        <nav>
          {nav('play', 'Play')}
          {nav('leaderboard', 'Leaderboard')}
          {user ? (
            <>
              <span className="who">
                {user.username} · rating {user.ratings[game ? game.size : size]}
              </span>
              <button className="secondary" onClick={logOut}>Log out</button>
            </>
          ) : (
            nav('account', 'Log in / Register')
          )}
        </nav>
      </header>

      {view === 'account' && !user && <AuthPanel onSubmit={authenticate} />}

      {view === 'leaderboard' && <Leaderboard me={user?.username} />}

      {view === 'play' && !game && (
        <>
          <p className="subtitle">Play Go against a Monte Carlo tree search engine.</p>
          <div className="setup">
            <label>
              Board size
              <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
                <option value={9}>9 x 9</option>
                <option value={13}>13 x 13</option>
                <option value={19}>19 x 19</option>
              </select>
            </label>
            <label>
              You play
              <select value={color} onChange={(e) => setColor(e.target.value)}>
                <option value="black">Black (moves first)</option>
                <option value="white">White</option>
              </select>
            </label>
            <button onClick={start} disabled={busy}>
              {busy ? 'Starting…' : 'Start game'}
            </button>
            {!user && <p className="hint">Playing as a guest. Log in to get a rating.</p>}
          </div>
          {error && <p role="alert" className="error">{error}</p>}
        </>
      )}

      {view === 'play' && game && (
        <>
          <p className="status" aria-live="polite">{statusText(game, busy)}</p>
          {game.over && game.rated && game.rating_change != null && (
            <p className="status">
              Rating change: {game.rating_change > 0 ? '+' : ''}
              {game.rating_change}
            </p>
          )}
          {game.over && !game.rated && (
            <p className="hint">Log in to get a rating for your games.</p>
          )}
          <Board game={game} onPlay={play} disabled={busy || game.over} pending={pending} />
          {error && <p role="alert" className="error">{error}</p>}
          <div className="actions">
            {!game.over && (
              <button onClick={pass} disabled={busy}>Pass</button>
            )}
            <button
              className="secondary"
              onClick={() => {
                setGame(null)
                setError(null)
              }}
            >
              New game
            </button>
          </div>
        </>
      )}
    </main>
  )
}
