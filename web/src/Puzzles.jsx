import { useEffect, useRef, useState } from 'react'
import Board from './Board.jsx'
import MiniBoard from './MiniBoard.jsx'
import { getPuzzleHint, getPuzzles, tryPuzzle } from './api.js'
import { columnLabel } from './board.js'
import { recordSolve, solvedIds } from './progress.js'
import { cropToStones } from './crop.js'
import { puzzleName, t } from './i18n.js'

const REPLY_MS = 650 // a moment before White answers

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Hard', 'Expert', 'Master']
const PER_PAGE = 24

const goalOf = (puzzle) =>
  puzzle.kind === 'kill'
    ? {
        title: t('Kill the White group'),
        detail: t('Capture it, or leave it no way to make two eyes. Winning by ko does not count.'),
      }
    : {
        title: t('Capture the marked stone'),
        detail: t('Moves: {n}. White may answer in any way.', { n: puzzle.moves }),
      }

const FEEDBACK = {
  start: ['Your move', 'Black plays first. Click a point on the board.'],
  continue: ['Good move', 'White has answered. Keep going.'],
  solved: ['Solved', 'White cannot get out of this.'],
  wrong: ['Not that one', 'White can escape now. Start over and look again.'],
  illegal: ['Not allowed', 'You cannot play there. Pick another point.'],
}

// The list of puzzles, and the board for the one you pick.
export default function Puzzles({ initialId = null }) {
  const [data, setData] = useState(null)
  const [id, setId] = useState(initialId) // null shows the list
  const [moves, setMoves] = useState([])
  const [result, setResult] = useState(null) // null until a move is made
  const [hint, setHint] = useState(null)
  const [placed, setPlaced] = useState(null) // your stone, while White thinks
  const [busy, setBusy] = useState(false)
  const [solved, setSolved] = useState(solvedIds)
  const [error, setError] = useState(null)
  const [level, setLevel] = useState('All')
  const [query, setQuery] = useState('')
  const [unsolved, setUnsolved] = useState(false)
  const [page, setPage] = useState(0)
  const attempt = useRef(0) // goes up when you change puzzle or start over

  useEffect(() => {
    getPuzzles().then(setData).catch((e) => setError(e.message))
  }, [])

  if (!data) {
    return error ? <p role="alert" className="error">{error}</p> : <p className="hint">{t('Loading…')}</p>
  }

  function open(next) {
    attempt.current += 1
    setBusy(false)
    setId(next)
    setMoves([])
    setResult(null)
    setHint(null)
    setPlaced(null)
    setError(null)
  }

  const tile = (p, label) => (
    <button key={p.id} className="puzzle-tile" onClick={() => open(p.id)}>
      <MiniBoard board={p.board} />
      <strong>{label ?? puzzleName(p.title)}</strong>
      <span className={solved.includes(p.id) ? 'done' : ''}>
        {solved.includes(p.id) ? t('Solved ✓') : goalOf(p).title}
      </span>
    </button>
  )

  if (!id) {
    const today = data.puzzles.find((p) => p.id === data.daily)
    const words = query.trim().toLowerCase()
    const found = data.puzzles.filter(
      (p) =>
        (level === 'All' || p.level === level) &&
        (!unsolved || !solved.includes(p.id)) &&
        `${p.title} ${p.level} ${puzzleName(p.title)} ${t(p.level)}`.toLowerCase().includes(words),
    )
    const pages = Math.max(1, Math.ceil(found.length / PER_PAGE))
    const current = Math.min(page, pages - 1)
    const done = data.puzzles.filter((p) => solved.includes(p.id)).length
    const filter = (change) => (value) => {
      change(value)
      setPage(0)
    }

    return (
      <div className="puzzle-home">
        <section className="card today">
          <div>
            <p className="eyebrow">{t('Today’s puzzle · {level}', { level: t(today.level) })}</p>
            <h2>{goalOf(today).title}</h2>
            <p className="hint">{goalOf(today).detail}</p>
            <button onClick={() => open(today.id)}>{t('Solve it')}</button>
          </div>
          <MiniBoard board={today.board} />
        </section>
        <section className="card" aria-label={t('Puzzle library')}>
          <div className="toolbar">
            <h2>{t('Library')}</h2>
            <span className="hint">{t('{done} of {total} solved', { done, total: data.puzzles.length })}</span>
          </div>
          <div className="chips" role="group" aria-label={t('Level')}>
            {['All', ...LEVELS.filter((name) => data.puzzles.some((p) => p.level === name))].map((name) => (
              <button key={name} aria-pressed={level === name} onClick={() => filter(setLevel)(name)}>
                {t(name)}
              </button>
            ))}
          </div>
          <div className="toolbar">
            <input
              type="search"
              aria-label={t('Search puzzles')}
              placeholder={t('Search by name or number')}
              value={query}
              onChange={(e) => filter(setQuery)(e.target.value)}
            />
            <label className="inline check">
              <input type="checkbox" checked={unsolved} onChange={(e) => filter(setUnsolved)(e.target.checked)} />
              {t('Unsolved only')}
            </label>
          </div>
          {found.length === 0 && <p className="hint">{t('No puzzles match.')}</p>}
          <div className="puzzle-grid">
            {found.slice(current * PER_PAGE, (current + 1) * PER_PAGE).map((p) => tile(p))}
          </div>
          {pages > 1 && (
            <div className="pager">
              <button className="secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>
                {t('Previous')}
              </button>
              <span className="hint">{t('Page {page} of {pages}', { page: current + 1, pages })}</span>
              <button className="secondary" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
                {t('Next')}
              </button>
            </div>
          )}
        </section>
      </div>
    )
  }

  const index = data.puzzles.findIndex((p) => p.id === id)
  const puzzle = data.puzzles[index]
  const next = data.puzzles[(index + 1) % data.puzzles.length]
  const board = result?.board ?? puzzle.board
  const status = result?.status ?? 'start'
  const finished = status === 'solved' || status === 'wrong'
  const goal = goalOf(puzzle)

  async function play(row, col) {
    if (busy || finished) return
    const line = [...moves, [row, col]]
    setBusy(true)
    setError(null)
    setHint(null)
    setPlaced({ row, col })
    const mine = attempt.current
    try {
      const [answer] = await Promise.all([
        tryPuzzle(puzzle.id, line),
        new Promise((done) => setTimeout(done, REPLY_MS)),
      ])
      if (answer.status === 'solved') recordSolve(puzzle.id)
      if (mine !== attempt.current) return
      if (answer.status !== 'illegal') setMoves(line)
      setResult(answer.status === 'illegal' ? { ...answer, board } : answer)
      if (answer.status === 'solved') setSolved(solvedIds())
    } catch (e) {
      if (mine === attempt.current) setError(e.message)
    } finally {
      if (mine === attempt.current) {
        setPlaced(null)
        setBusy(false)
      }
    }
  }

  async function showHint() {
    setBusy(true)
    const mine = attempt.current
    try {
      const { point } = await getPuzzleHint(puzzle.id, moves)
      if (mine === attempt.current) setHint(point)
    } catch (e) {
      if (mine === attempt.current) setError(e.message)
    } finally {
      if (mine === attempt.current) setBusy(false)
    }
  }

  const reply = result?.reply
  const [title, detail] = busy ? ['Reading…', 'White is working out an answer.'] : FEEDBACK[status]

  return (
    <div className="game-layout">
      <div className="board-wrap">
        <Board
          game={{
            size: puzzle.board.length,
            board,
            last_move: reply ? { row: reply[0], col: reply[1] } : null,
          }}
          onPlay={play}
          disabled={finished || busy}
          pending={placed}
          ghost="black"
          marked={puzzle.target}
          crop={cropToStones(puzzle.board)}
        />
      </div>
      <aside className="card side">
        <button className="link back" onClick={() => open(null)}>{t('← All puzzles')}</button>
        <div>
          <p className="eyebrow">{puzzle.title.startsWith(puzzle.level) ? puzzleName(puzzle.title) : `${t(puzzle.level)} · ${puzzleName(puzzle.title)}`}</p>
          <h2 className="goal">{goal.title}</h2>
          <p className="hint">{goal.detail}</p>
          {puzzle.title.startsWith('Gokyo') && (
            <p className="hint">{t('Adapted from Gokyo Shumyo (1822): a wall was added and the answer checked by computer.')}</p>
          )}
        </div>
        <div role="status" className={`verdict ${status}`}>
          <strong>{t(title)}</strong>
          <span>{t(detail)}</span>
        </div>
        {hint && (
          <p className="hint-point">
            {t('Try {point}.', { point: `${columnLabel(hint[1])}${puzzle.board.length - hint[0]}` })}
          </p>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions">
          <button className="secondary" onClick={() => open(puzzle.id)}>{t('Start over')}</button>
          {!finished && (
            <button className="secondary" onClick={showHint} disabled={busy}>{t('Hint')}</button>
          )}
          <button onClick={() => open(next.id)}>{t('Next puzzle')}</button>
        </div>
      </aside>
    </div>
  )
}
