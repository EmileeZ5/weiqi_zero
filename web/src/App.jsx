import { useState } from 'react'
import Board from './Board.jsx'
import { statusText } from './board.js'
import { createGame, playMove } from './api.js'

export default function App() {
  const [size, setSize] = useState(9)
  const [color, setColor] = useState('black')
  const [game, setGame] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(null)

  // Run a request, show a spinner-ish state while it runs, report errors.
  async function run(request) {
    setBusy(true)
    setError(null)
    try {
      setGame(await request())
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  const start = () => run(() => createGame(size, color))

  function play(row, col) {
    if (busy) return
    setPending({ row, col })
    run(() => playMove(game.id, { row, col }))
  }

  function pass() {
    if (busy) return
    run(() => playMove(game.id, { is_pass: true }))
  }

  if (!game) {
    return (
      <main className="page">
        <h1>weiqi_zero</h1>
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
        </div>
        {error && <p role="alert" className="error">{error}</p>}
      </main>
    )
  }

  return (
    <main className="page">
      <h1>weiqi_zero</h1>
      <p className="status" aria-live="polite">{statusText(game, busy)}</p>
      <Board game={game} onPlay={play} disabled={busy || game.over} pending={pending} />
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        {!game.over && (
          <button onClick={pass} disabled={busy}>Pass</button>
        )}
        <button className="secondary" onClick={() => { setGame(null); setError(null) }}>
          New game
        </button>
      </div>
    </main>
  )
}
