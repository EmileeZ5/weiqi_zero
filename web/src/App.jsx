import About from './About.jsx'
import Legal from './Legal.jsx'
import Learn from './Learn.jsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import AccountPage from './AccountPage.jsx'
import AuthPanel from './AuthPanel.jsx'
import Footer from './Footer.jsx'
import GamePage from './GamePage.jsx'
import Games from './Games.jsx'
import Home from './Home.jsx'
import PlayPage from './PlayPage.jsx'
import ReplayViewer from './ReplayViewer.jsx'
import ProfilePage from './ProfilePage.jsx'
import Leaderboard from './Leaderboard.jsx'
import Puzzles from './Puzzles.jsx'
import Scenery from './Scenery.jsx'
import SearchPage from './SearchPage.jsx'
import Sidebar from './Sidebar.jsx'
import { toTop } from './scroll.js'
import { useSettings } from './settings.js'
import * as api from './api.js'
import { forgetCurrent, getCurrent, keepCurrent } from './current.js'
import { t } from './i18n.js'
import { getSeat, setSeat } from './seats.js'
import { getToken, setToken } from './session.js'

// Put the game id in the address bar so a refresh (or the invite link) finds it again.
function showGameInUrl(id) {
  const url = new URL(window.location.href)
  if (id) url.searchParams.set('game', id)
  else url.searchParams.delete('game')
  window.history.replaceState(null, '', url)
}

function forgetReplayUrl() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('replay')) return
  url.searchParams.delete('replay')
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
    a.resigned === b.resigned &&
    a.draw_offer === b.draw_offer &&
    a.clock?.running === b.clock?.running &&
    a.waiting === b.waiting &&
    a.you === b.you &&
    a.board.flat().join() === b.board.flat().join()
  )
}

export default function App({ pollMs = 2000, replyMs = 650 }) {
  const settings = useSettings()
  const [puzzleId, setPuzzleId] = useState(null) // puzzle to open straight away
  const [recordId, setRecordId] = useState(null) // game record to open straight away
  const [librarySearch, setLibrarySearch] = useState(null) // and a search to open the library with
  const [startMode, setStartMode] = useState('local') // picked on the home screen
  const [reviewing, setReviewing] = useState(null) // the replay of a game just played
  const [authMode, setAuthMode] = useState('login')
  const [player, setPlayer] = useState(null) // whose profile is open
  // An invite link or a refresh goes straight to its game.
  const [view, setView] = useState(() =>
    new URLSearchParams(window.location.search).has('game') ? 'play' : 'home',
  ) // 'home' | 'play' | 'puzzles' | 'games' | 'leaderboard' | 'account' | 'review'
  const [user, setUser] = useState(null) // { username, ratings } or null for a guest
  // Who the computer is, and on which board sizes it has difficulty levels.
  const [computer, setComputer] = useState({ name: 'weiqi_zero AI', level_sizes: [9] })

  const [game, setGame] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(null)
  const busyRef = useRef(false)
  const table = useRef(0) // goes up when a game is left, so late answers are dropped

  // The unfinished game this browser can go back to.
  useEffect(() => {
    if (game) keepCurrent(game)
  }, [game])
  const unfinished = game ? null : getCurrent()

  async function resume() {
    setError(null)
    try {
      const state = await api.getGame(unfinished, getSeat(unfinished))
      setGame(withoutToken(state))
      showGameInUrl(state.id)
      setView('play')
    } catch (e) {
      if (e.status === 404) forgetCurrent()
      setError(e.message)
    }
  }

  // Pressing Play never starts a second game: it takes you back to the one you
  // are in. Only when there is none does it open the new-game panel.
  async function goPlay() {
    setError(null)
    if (game) {
      if (game.over) closeGame()
      setView('play')
      return
    }
    const id = getCurrent()
    if (!id) return setView('play')
    const mine = table.current
    try {
      const state = await api.getGame(id, getSeat(id))
      if (mine !== table.current) return
      if (state.over) {
        forgetCurrent()
      } else {
        setGame(withoutToken(state))
        showGameInUrl(state.id)
      }
      setView('play')
    } catch (e) {
      if (e.status !== 404) return setError(e.message)
      forgetCurrent()
      setView('play')
    }
  }

  // Nobody has joined yet, so the invite can simply be dropped.
  function cancelInvite() {
    forgetCurrent()
    setStartMode('online')
    closeGame()
  }

  useEffect(() => {
    api.getOpponent()?.then(setComputer).catch(() => {})
  }, [])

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

  // The server turned the saved login down (expired, or signed out elsewhere).
  useEffect(() => {
    const forget = () => setUser(null)
    window.addEventListener('weiqi:signed-out', forget)
    return () => window.removeEventListener('weiqi:signed-out', forget)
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
        setView('home')
      })
  }, [])

  // Opened with ?replay=ID, a shared link to a finished game.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('replay')
    if (!id) return
    api
      .getGameReplay(id)
      .then((found) => {
        setReviewing(found)
        setView('review')
      })
      .catch((e) => {
        setError(e.message)
        forgetReplayUrl()
      })
  }, [])

  // The shared link stays in the address bar only while its game is on screen.
  useEffect(() => {
    if (view !== 'home' && view !== 'review') forgetReplayUrl()
  }, [view])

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

  // A clock looks empty: the server decides whether it really is.
  const flag = useCallback(() => {
    if (!gameId) return
    api
      .getGame(gameId, getSeat(gameId))
      .then((latest) =>
        setGame((current) => (current?.id === latest.id ? withoutToken(latest) : current)),
      )
      .catch((e) => setError(e.message))
  }, [gameId])

  async function authenticate(mode, username, password) {
    const data = await (mode === 'register' ? api.register : api.login)(username, password)
    setToken(data.token)
    setUser({ username: data.username, ratings: data.ratings, avatar: data.avatar })
    if (mode === 'register') openProfile(data.username) // meet your new page
    else setView('home')
  }

  const openProfile = (name) => {
    setPlayer(name)
    setView('profile')
    toTop()
  }

  useEffect(toTop, [view])

  // Put the game away. Anything still on its way from the server is out of date.
  const closeGame = () => {
    table.current += 1
    busyRef.current = false
    setBusy(false)
    setPending(null)
    setGame(null)
    showGameInUrl(null)
  }

  function leave() {
    closeGame()
    setError(null)
    setView('home')
  }

  // Finished with this game: straight back to choosing the next one.
  function playAnother() {
    setStartMode(game.mode)
    closeGame()
    setError(null)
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
    leave()
  }

  // Run a request that returns a game, show a busy state meanwhile, report errors.
  // `pause` is the shortest time before an answer from the computer is shown.
  const run = useCallback(async (request, pause = 0) => {
    busyRef.current = true
    setBusy(true)
    setError(null)
    const mine = table.current
    try {
      const [state] = await Promise.all([request(), new Promise((done) => setTimeout(done, pause))])
      if (state.seat_token) setSeat(state.id, state.seat_token)
      if (mine !== table.current) return
      setGame(withoutToken(state))
      showGameInUrl(state.id)
      if (state.over && state.rated) refreshUser()
    } catch (e) {
      if (mine === table.current) setError(e.message)
    } finally {
      if (mine === table.current) {
        busyRef.current = false
        setBusy(false)
        setPending(null)
      }
    }
  }, [])

  const start = (mode, size, color, rules) =>
    run(async () => {
      const state = await api.createGame(size, color, mode, rules)
      setView('play')
      return state
    })
  const join = () => run(() => api.joinGame(game.id))

  function play(row, col) {
    if (busy) return
    if (game.mode === 'ai') setPending({ row, col })
    const pause = game.mode === 'ai' ? replyMs : 0
    run(() => api.playMove(game.id, { row, col }, getSeat(game.id)), pause)
  }

  function resign() {
    if (busy) return
    run(() => api.resignGame(game.id, getSeat(game.id)))
  }

  function draw(accept = true) {
    if (busy) return
    const call = accept ? api.offerDraw : api.declineDraw
    run(() => call(game.id, getSeat(game.id)))
  }

  function pass() {
    if (busy) return
    run(() => api.playMove(game.id, { is_pass: true }, getSeat(game.id)))
  }

  return (
    <div className="app" data-view={view}>
      {/* The scenery only moves on the home screen. */}
      <Scenery moving={view === 'home' && settings.background} />
      <Sidebar
        view={view}
        user={user}
        onNavigate={(next) => {
          setPuzzleId(null)
          setRecordId(null)
          setLibrarySearch(null)
          setStartMode('local')
          // Going home puts the game away; the home screen offers it back.
          if (next === 'home') return leave()
          if (next === 'play') return goPlay()
          setView(next)
        }}
        onProfile={() => openProfile(user?.username ?? null)}
      />
      <div className="page">
      <main>
        {unfinished && (view === 'home' || view === 'play') && (
          <div className="card resume">
            <span>{t('You have a game in progress.')}</span>
            <button onClick={resume}>{t('Resume game')}</button>
          </div>
        )}
        {view === 'account' && !user && <AuthPanel initialMode={authMode} onSubmit={authenticate} onLegal={setView} />}

        {view === 'account' && user && (
          <AccountPage
            user={user}
            onBack={() => openProfile(user.username)}
            onLogOut={logOut}
            onDeleted={() => {
              setToken(null)
              setUser(null)
              closeGame()
              setView('home')
            }}
          />
        )}

        {view === 'puzzles' && <Puzzles initialId={puzzleId} />}

        {view === 'games' && <Games initialId={recordId} initialSearch={librarySearch} />}

        {view === 'leaderboard' && <Leaderboard />}

        {view === 'learn' && (
          <Learn
            onAbout={() => setView('about')}
            onPlay={(mode) => {
              setStartMode(mode)
              goPlay()
            }}
          />
        )}

        {view === 'about' && (
          <About
            onSearch={(filters) => {
              setRecordId(null)
              setLibrarySearch(filters)
              setView('games')
            }}
          />
        )}

        {(view === 'privacy' || view === 'terms') && <Legal page={view} />}

        {view === 'search' && <SearchPage onPlayer={openProfile} />}

        {view === 'profile' && (
          <ProfilePage
            name={player ?? user?.username}
            me={user?.username}
            onAvatar={(avatar) => setUser((u) => ({ ...u, avatar }))}
            onAccount={() => setView('account')}
            onLogOut={logOut}
            onSignUp={() => {
              setAuthMode('register')
              setView('account')
            }}
            onLogIn={() => {
              setAuthMode('login')
              setView('account')
            }}
          />
        )}

        {view === 'play' && !game && (
          <PlayPage initialMode={startMode} onStart={start} busy={busy} error={error} computer={computer} />
        )}

        {view === 'home' && (
          <Home
            onLearn={() => setView('learn')}
            onPlay={(mode) => {
              setStartMode(mode)
              goPlay()
            }}
            onRecord={(id) => {
              setRecordId(id)
              setLibrarySearch(null)
              setView('games')
            }}
            onPuzzle={(id) => {
              setPuzzleId(id)
              setView('puzzles')
            }}
            error={error}
          />
        )}

        {view === 'review' && reviewing && <ReplayViewer
            replay={reviewing}
            closeLabel={game ? '← Back to the game' : undefined}
            onClose={() => {
              forgetReplayUrl()
              setView(game ? 'play' : 'home')
            }}
          />}

        {view === 'play' && game && (
          <GamePage
            game={game}
            busy={busy}
            pending={pending}
            error={error}
            onPlay={play}
            onPass={pass}
            onNewGame={playAnother}
            onJoin={join}
            onResign={resign}
            onCancelInvite={cancelInvite}
            onDraw={draw}
            onFlag={flag}
            username={user?.username}
            avatar={user?.avatar}
            computer={computer.name}
            onProfile={() => openProfile(user?.username ?? null)}
            onReview={() =>
              api
                .getGameReplay(game.id)
                .then((found) => {
                  setReviewing(found)
                  setView('review')
                })
                .catch((e) => setError(e.message))
            }
          />
        )}
      </main>

    </div>
    {/* Nothing below the board on the play screen, so it never needs to scroll. */}
    {view !== 'play' && view !== 'leaderboard' && (
      <Footer
        onNavigate={(next) => {
          setView(next)
          document.documentElement.scrollTop = 0
        }}
      />
    )}
    </div>
  )
}
