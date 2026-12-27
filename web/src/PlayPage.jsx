import { useState } from 'react'
import Board from './Board.jsx'
import { COLOURS, ICONS, SIZES, Segmented } from './choices.jsx'
import Logo from './Logo.jsx'
import { t } from './i18n.js'

const MODES = [
  ['local', 'Two players, one computer', 'Same screen'],
  ['online', 'Play a friend online', 'Friend online'],
  ['ai', 'Play the computer', 'Computer'],
]

const emptyBoard = (size) => Array.from({ length: size }, () => Array(size).fill(0))

const RULES = [['chinese', 'Chinese'], ['japanese', 'Japanese']]
const KOMIS = [['usual', 'Usual'], [0.5, '0.5'], [5.5, '5.5'], [6.5, '6.5'], [7.5, '7.5']]
const SCORE_CHECK = [[true, 'Any time'], [false, 'Only at the end']]

// Main minutes each, then byo-yomi as "periods x seconds".
const CLOCKS = [['none', 'No clock'], ['10+3x30', '10m'], ['20+5x30', '20m'], ['30+5x60', '30m'], ['60+5x60', '60m']]


// Who will sit on each side of the board with these choices.
const seatName = (mode, color, side, computer) => {
  if (mode === 'local') return t(side === 'black' ? 'Player 1' : 'Player 2')
  if (side === color) return t('You')
  return mode === 'ai' ? computer : t('Friend')
}

// The strip above or below the preview, like the ones shown during a game.
function Seat({ side, mode, color, clock, computer }) {
  const name = seatName(mode, color, side, computer)
  const ai = mode === 'ai' && side !== color
  return (
    <div className={`player glass-${side}`}>
      <span className="strip-who">
        <span className={ai ? 'portrait ai' : 'portrait'}>
          {ai ? <Logo /> : mode === 'local' ? (side === 'black' ? '1' : '2') : name[0]}
          <span className={`dot dot-${side}`} />
        </span>
        <span className="identity-lines">
          <span className="player-name">{name}</span>
          <span className="sub">{t(side === 'black' ? 'Black' : 'White')}</span>
        </span>
      </span>
      <span className="clock">{clock === 'none' ? '∞' : `${clock.split('+')[0]}:00`}</span>
    </div>
  )
}

const LEVELS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]

const clockRules = (choice) => {
  if (choice === 'none') return {}
  const [minutes, periods, period_seconds] = choice.split(/[+x]/).map(Number)
  return { minutes, periods, period_seconds }
}

// The Play screen: the board beside the choices for a new game.
// `onStart(mode, size, color, rules)` creates the game.
export default function PlayPage({ onStart, busy, error, initialMode = 'local', computer }) {
  const [mode, setMode] = useState(initialMode)
  const [size, setSize] = useState(9)
  const [color, setColor] = useState('black')
  const [level, setLevel] = useState('medium')
  const [clock, setClock] = useState('none')
  const [scoring, setScoring] = useState('chinese')
  const [komi, setKomi] = useState('usual')
  const [scoreCheck, setScoreCheck] = useState(true)

  const action = { local: 'Start local game', online: 'Create invite link', ai: 'Start game' }[mode]
  const mine = mode === 'local' ? 'black' : color
  const far = mine === 'black' ? 'white' : 'black'

  return (
    <div className="play-screen">
      <div className="table">
        {/* The board you are about to play on. */}
        <div className="preview playing">
          <div aria-hidden="true"><Seat side={far} mode={mode} color={mine} clock={clock} computer={computer.name} /></div>
          <Board game={{ size, board: emptyBoard(size), last_move: null }} disabled />
          <div aria-hidden="true"><Seat side={mine} mode={mode} color={mine} clock={clock} computer={computer.name} /></div>
        </div>
        <section className="card play-panel" aria-label={t('New game')}>
          <h2>{t('Play Go')}</h2>
          <div className="opponents" role="tablist" aria-label={t('Opponent')}>
            {MODES.map(([name, title, short]) => (
              <button
                key={name}
                id={`tab-${name}`}
                role="tab"
                aria-selected={mode === name}
                aria-controls="new-game"
                aria-label={t(title)}
                onClick={() => setMode(name)}
              >
                <svg className="mode-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>
                {t(short)}
              </button>
            ))}
          </div>
          <div id="new-game" role="tabpanel" aria-labelledby={`tab-${mode}`}>
            <Segmented name="size" legend="Board size" options={SIZES} value={size} onChange={setSize} />
            {mode === 'ai' && computer.level_sizes.includes(size) && (
              <Segmented name="level" legend="Difficulty" options={LEVELS} value={level} onChange={setLevel} />
            )}
            {mode !== 'local' && (
              <Segmented name="color" legend="You play" options={COLOURS} value={color} onChange={setColor} />
            )}
            <Segmented name="clock" legend="Clock" options={CLOCKS} value={clock} onChange={setClock} />
            {/* Always takes its line, so choosing a clock doesn't move what's below. */}
            <p className="clock-note">
              {clock === 'none' ? '\u00a0' : t('Byo-yomi {n} × {s}s', { n: clockRules(clock).periods, s: clockRules(clock).period_seconds })}
            </p>
            <details className="rules">
              <summary>
                <span>{t('Game rules')}</span>
                <small>{t(scoring === 'japanese' ? 'Japanese' : 'Chinese')} · {t('Komi')} {komi === 'usual' ? t('Usual') : komi}</small>
              </summary>
              <Segmented name="scoring" legend="Counting rules" options={RULES} value={scoring} onChange={setScoring} />
              <Segmented name="komi" legend="Komi" options={KOMIS} value={komi} onChange={setKomi} />
              <Segmented name="score-check" legend="Checking the score" options={SCORE_CHECK} value={scoreCheck} onChange={setScoreCheck} />
            </details>
            <button
              className="start"
              disabled={busy}
              onClick={() =>
                onStart(mode, size, mode === 'local' ? 'black' : color, {
                  scoring,
                  komi: komi === 'usual' ? null : komi,
                  score_check: scoreCheck,
                  ...(mode === 'ai' && computer.level_sizes.includes(size) ? { level } : {}),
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
