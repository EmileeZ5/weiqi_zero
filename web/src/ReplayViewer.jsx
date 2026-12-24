import { useEffect, useMemo, useState } from 'react'
import Board from './Board.jsx'
import SaveGame from './SaveGame.jsx'
import { replayFrames } from './replay.js'
import { t } from './i18n.js'

const STEP_MS = 900

// Step through a finished game with buttons, the slider or the arrow keys.
export default function ReplayViewer({ replay, onClose, closeLabel = 'Back to all games' }) {
  const frames = useMemo(() => replayFrames(replay), [replay])
  const total = frames.length - 1
  const [move, setMove] = useState(0)
  const [playing, setPlaying] = useState(false)
  const frame = frames[Math.min(move, total)]

  const go = (next) => {
    setPlaying(false)
    setMove((current) => Math.max(0, Math.min(total, next(current))))
  }

  useEffect(() => {
    if (!playing) return undefined
    if (move >= total) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => setMove(move + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [playing, move, total])

  useEffect(() => {
    const onKey = (event) => {
      if (event.target.tagName === 'INPUT') return
      if (event.key === 'ArrowLeft') go((n) => n - 1)
      if (event.key === 'ArrowRight') go((n) => n + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const control = (label, symbol, action) => (
    <button className="secondary" aria-label={label} title={label} onClick={action}>
      {symbol}
    </button>
  )

  return (
    <div className="game-layout">
      <div className="board-wrap">
        <Board game={{ size: replay.size, board: frame.board, last_move: frame.last }} disabled />
      </div>
      <aside className="card side">
        <h2 className="status">
          {replay.black} <span className="versus">vs</span> {replay.white}
        </h2>
        <p className="hint">{[replay.event, replay.date, replay.result].filter(Boolean).join(' · ')}</p>
        <form
          className="jump"
          onSubmit={(event) => {
            event.preventDefault()
            const field = event.target.elements.move
            const wanted = Number.parseInt(field.value, 10)
            if (!Number.isNaN(wanted)) go(() => wanted)
            field.blur()
          }}
        >
          <label>
            {t('Go to move')}
            {/* A new key resets the box to the move on screen. */}
            <input key={move} name="move" type="number" min="0" max={total} defaultValue={move} />
          </label>
          <span className="move-count">
            {t('Move {move} of {total}', { move, total })}
            {move > 0 && !replay.moves[move - 1].point && ` ${t('(pass)')}`}
          </span>
        </form>
        <input
          type="range"
          aria-label={t('Move number')}
          min="0"
          max={total}
          value={move}
          onChange={(e) => go(() => Number(e.target.value))}
        />
        <div className="replay-controls">
          {control(t('First move'), '⏮︎', () => go(() => 0))}
          {control(t('Previous move'), '‹', () => go((n) => n - 1))}
          <button
            onClick={() => {
              if (!playing && move >= total) setMove(0)
              setPlaying(!playing)
            }}
          >
            {t(playing ? 'Pause' : 'Play')}
          </button>
          {control(t('Next move'), '›', () => go((n) => n + 1))}
          {control(t('Last move'), '⏭︎', () => go(() => total))}
        </div>
        <p className="hint">
          {t('Captured: Black {black}, White {white}', frame.captures)}
        </p>
        {/* One of your own games with no result yet is still being played. */}
        {!(replay.id && !replay.result) && <SaveGame replay={replay} linkId={replay.id} />}
        <button className="link" onClick={onClose}>{t(closeLabel)}</button>
      </aside>
    </div>
  )
}
