import { useState } from 'react'
import Board from './Board.jsx'
import { COLOURS, ICONS, SIZES, Segmented } from './choices.jsx'
import { t } from './i18n.js'
import { useSettings } from './settings.js'

const MODES = [
  ['local', 'Two players, one computer', 'Take turns on the same screen, like a real board.'],
  ['online', 'Play a friend online', 'Send a link and play from anywhere.'],
  ['ai', 'Play the computer', 'Practise against the AI. Ranked play is coming soon.'],
]

const emptyBoard = (size) => Array.from({ length: size }, () => Array(size).fill(0))

const RULES = [['chinese', 'Chinese'], ['japanese', 'Japanese']]
const KOMIS = [['usual', 'Usual'], [0.5, '0.5'], [5.5, '5.5'], [6.5, '6.5'], [7.5, '7.5']]
const SCORE_CHECK = [[true, 'Any time'], [false, 'Only at the end']]

// Minutes each, and seconds added after every move.
const CLOCKS = [['none', 'No clock'], ['3+2', '3 + 2'], ['5+5', '5 + 5'], ['10+5', '10 + 5'], ['20+10', '20 + 10']]

const clockRules = (choice) => {
  if (choice === 'none') return {}
  const [minutes, increment] = choice.split('+').map(Number)
  return { minutes, increment }
}

// The Play screen: the board beside the choices for a new game.
// `onStart(mode, size, color, rules)` creates the game.
export default function PlayPage({ onStart, busy, error, initialMode = 'local' }) {
  const [mode, setMode] = useState(initialMode)
  const [size, setSize] = useState(9)
  const [color, setColor] = useState('black')
  const [clock, setClock] = useState('none')
  const usual = useSettings().scoring
  const [scoring, setScoring] = useState(null)
  const [komi, setKomi] = useState('usual')
  const [scoreCheck, setScoreCheck] = useState(true)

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
            <Segmented name="clock" legend="Clock (minutes + seconds a move)" options={CLOCKS} value={clock} onChange={setClock} />
            <details className="rules">
              <summary>{t('Game rules')}</summary>
              <Segmented name="scoring" legend="Counting rules" options={RULES} value={scoring ?? usual} onChange={setScoring} />
              <Segmented name="komi" legend="Komi" options={KOMIS} value={komi} onChange={setKomi} />
              <Segmented name="score-check" legend="Checking the score" options={SCORE_CHECK} value={scoreCheck} onChange={setScoreCheck} />
              {mode === 'online' && <p className="rules-line">{t('Your friend sees these rules before joining.')}</p>}
            </details>
            <button
              className="start"
              disabled={busy}
              onClick={() =>
                onStart(mode, size, mode === 'local' ? 'black' : color, {
                  scoring: scoring ?? usual,
                  komi: komi === 'usual' ? null : komi,
                  score_check: scoreCheck,
                  ...clockRules(clock),
                })
              }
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
