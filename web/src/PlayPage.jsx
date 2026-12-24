import { useState } from 'react'
import Board from './Board.jsx'
import { COLOURS, ICONS, SIZES, Segmented } from './choices.jsx'
import { t } from './i18n.js'

const MODES = [
  ['local', 'Two players, one computer', 'Take turns on the same screen, like a real board.'],
  ['online', 'Play a friend online', 'Send a link and play from anywhere.'],
  ['ai', 'Play the computer', 'Practise against the AI. Ranked play is coming soon.'],
]

const emptyBoard = (size) => Array.from({ length: size }, () => Array(size).fill(0))

// The Play screen: the board beside the choices for a new game. `onStart(mode, size, color)` creates the game.
export default function PlayPage({ onStart, busy, error, initialMode = 'local' }) {
  const [mode, setMode] = useState(initialMode)
  const [size, setSize] = useState(9)
  const [color, setColor] = useState('black')

  const action = { local: 'Start local game', online: 'Create invite link', ai: 'Start game' }[mode]
  const text = MODES.find(([name]) => name === mode)[2]

  return (
    <div className="play-screen">
      <div className="table">
        {/* The board you are about to play on. */}
        <div className="preview">
          <Board game={{ size, board: emptyBoard(size), last_move: null }} disabled />
        </div>
        <section className="card play-panel" aria-label={t('New game')}>
          <h2>{t('Play Go')}</h2>
          <p className="hint">{t('With a friend beside you, a friend far away, or the computer.')}</p>
          <div className="opponents" role="tablist" aria-label={t('Opponent')}>
            {MODES.map(([name, title]) => (
              <button
                key={name}
                id={`tab-${name}`}
                role="tab"
                aria-selected={mode === name}
                aria-controls="new-game"
                onClick={() => setMode(name)}
              >
                <svg className="mode-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>
                {t(title)}
              </button>
            ))}
          </div>
          <div id="new-game" role="tabpanel" aria-labelledby={`tab-${mode}`}>
            <p className="hint">{t(text)}</p>
            <Segmented name="size" legend="Board size" options={SIZES} value={size} onChange={setSize} />
            {mode !== 'local' && (
              <Segmented name="color" legend="You play" options={COLOURS} value={color} onChange={setColor} />
            )}
            <button
              className="start"
              disabled={busy}
              onClick={() => onStart(mode, size, mode === 'local' ? 'black' : color)}
            >
              {t(busy ? 'Starting…' : action)}
            </button>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
        </section>
      </div>
    </div>
  )
}
