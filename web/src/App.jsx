import { useCallback, useEffect, useRef, useState } from 'react'
import AuthPanel from './AuthPanel.jsx'
import Footer from './Footer.jsx'
import GamePage from './GamePage.jsx'
import Home from './Home.jsx'
import Leaderboard from './Leaderboard.jsx'
import Scenery from './Scenery.jsx'
import * as api from './api.js'
import { getSeat, setSeat } from './seats.js'
import { getToken, setToken } from './session.js'

// Put the game id in the address bar so a refresh (or the invite link) finds it again.
function showGameInUrl(id) {
  const url = new URL(window.location.href)
  if (id) url.searchParams.set('game', id)
  else url.searchParams.delete('game')
  window.history.replaceState(null, '', url)
}

// Keep the part of the reply that describes the game; the seat token is stored, not shown.
function withoutToken(state) {
  const { seat_token: _ignored, ...rest } = state
  return rest
}

function sameGame(a, b) {
  return (
    a.to_play === b.to_play &&
    a.over === b.over &&
    a.waiting === b.waiting &&
    a.you === b.you &&
    a.board.flat().join() === b.board.flat().join()
  )
}

export default function App({ pollMs = 2000 }) {
  const [view, setView] = useState('play') // 'play' | 'leaderboard' | 'account'
  const [user, setUser] = useState(null) // { username, ratings } or null for a guest

  const [game, setGame] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(null)
  const busyRef = useRef(false)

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

  // Opened with ?game=ID (an invite link, or a refresh): load that game.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('game')
    if (!id) return
    api
      .getGame(id, getSeat(id))
      .then((state) => setGame(withoutToken(state)))
      .catch((e) => {
        setError(e.message)
        showGameInUrl(null)
      })
  }, [])

  const refreshUser = () => {
    api.getMe().then(setUser).catch(() => {})
  }

  // Online games: ask the server for the latest board every couple of seconds,
  // so you see your friend's moves and know when they join.
  const gameId = game?.id
  const isOnline = game?.mode === 'online'
  const isOver = game?.over
  useEffect(() => {
    if (!gameId || !isOnline || isOver) return undefined
    const timer = setInterval(async () => {
      if (busyRef.current) return
      try {
        const latest = withoutToken(await api.getGame(gameId, getSeat(gameId)))
        setGame((current) =>
          current && current.id === gameId && !sameGame(current, latest) ? latest : current,
        )
      } catch {
        // a missed poll is fine; the next one will catch up
      }
    }, pollMs)
    return () => clearInterval(timer)
  }, [gameId, isOnline, isOver, pollMs])

  async function authenticate(mode, username, password) {
    const data = await (mode === 'register' ? api.register : api.login)(username, password)
    setToken(data.token)
    setUser({ username: data.username, ratings: data.ratings })
    setView('play')
  }

  function leave() {
    setGame(null)
    setError(null)
    showGameInUrl(null)
  }

  async function logOut() {
    try {
      await api.logout()
    } catch {
      // the token is dropped locally either way
    }
    setToken(null)
    setUser(null)
    leave()
  }

  // Run a request that returns a game, show a busy state meanwhile, report errors.
  const run = useCallback(async (request) => {
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      const state = await request()
      if (state.seat_token) setSeat(state.id, state.seat_token)
      setGame(withoutToken(state))
      showGameInUrl(state.id)
      if (state.over && state.rated) refreshUser()
    } catch (e) {
      setError(e.message)
    } finally {
      busyRef.current = false
      setBusy(false)
      setPending(null)
    }
  }, [])

  const start = (mode, size, color) => run(() => api.createGame(size, color, mode))
  const join = () => run(() => api.joinGame(game.id))

  function play(row, col) {
    if (busy) return
    if (game.mode === 'ai') setPending({ row, col })
    run(() => api.playMove(game.id, { row, col }, getSeat(game.id)))
  }

  function pass() {
    if (busy) return
    run(() => api.playMove(game.id, { is_pass: true }, getSeat(game.id)))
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
    <>
      <div className="page">
        {/* The scenery only moves on the home screen. */}
        <Scenery moving={view === 'play' && !game} />
        <header className="top">
          <button className="brand" onClick={() => setView('play')} aria-label="weiqi_zero home">
            <span className="logo" aria-hidden="true">
              <i className="logo-black" />
              <i className="logo-white" />
            </span>
            <h1>weiqi_zero</h1>
          </button>
          <nav>
            {nav('play', 'Play')}
            {nav('leaderboard', 'Leaderboard')}
            {user ? (
              <>
                <span className="who">
                  {user.username} · rating {user.ratings[game ? game.size : 9]}
                </span>
                <button className="secondary" onClick={logOut}>Log out</button>
            </>
          ) : (
            nav('account', 'Log in / Register')
          )}
        </nav>
      </header>

      <main>
        {view === 'account' && !user && <AuthPanel onSubmit={authenticate} />}

        {view === 'leaderboard' && <Leaderboard me={user?.username} />}

        {view === 'play' && !game && (
          <Home onStart={start} busy={busy} error={error} signedIn={Boolean(user)} />
        )}

        {view === 'play' && game && (
          <GamePage
            game={game}
            busy={busy}
            pending={pending}
            error={error}
            onPlay={play}
            onPass={pass}
            onLeave={leave}
            onJoin={join}
          />
        )}
      </main>

    </div>
    <Footer
      onNavigate={(next) => {
        setView(next)
        document.documentElement.scrollTop = 0
      }}
    />
    </>
  )
}
