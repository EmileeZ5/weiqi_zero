import { useState } from 'react'
import Board from './Board.jsx'
import { COLOURS, ICONS, SIZES, Segmented } from './choices.jsx'
import Logo from './Logo.jsx'
import { t } from './i18n.js'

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

const RULE_NOTES = { chinese: 'Stones and territory', japanese: 'Territory and captures' }
const SIZE_NOTES = { 9: 'Quick', 13: 'Medium', 19: 'Full board' }
const CLOCK_NOTES = { none: 'Relaxed', '3+2': 'Blitz', '5+5': 'Rapid', '10+5': 'Standard', '20+10': 'Long' }

// Who will sit on each side of the board with these choices.
const seatName = (mode, color, side) => {
  if (mode === 'local') return t(side === 'black' ? 'Player 1' : 'Player 2')
  if (side === color) return t('You')
  return mode === 'ai' ? 'weiqi_zero AI' : t('Friend')
}

// The strip above or below the preview, like the ones shown during a game.
function Seat({ side, mode, color, clock }) {
  const name = seatName(mode, color, side)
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
  const [minutes, increment] = choice.split('+').map(Number)
  return { minutes, increment }
}

// The Play screen: the board beside the choices for a new game.
// `onStart(mode, size, color, rules)` creates the game.
export default function PlayPage({ onStart, busy, error, initialMode = 'local' }) {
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
          <div aria-hidden="true"><Seat side={far} mode={mode} color={mine} clock={clock} /></div>
          <Board game={{ size, board: emptyBoard(size), last_move: null }} disabled />
          <div aria-hidden="true"><Seat side={mine} mode={mode} color={mine} clock={clock} /></div>
        </div>
        <section className="card play-panel" aria-label={t('New game')}>
          <h2>{t('Play Go')}</h2>
          <div className="opponents" role="tablist" aria-label={t('Opponent')}>
            {MODES.map(([name, title, text]) => (
              <button
                key={name}
                id={`tab-${name}`}
                role="tab"
                aria-selected={mode === name}
                aria-controls="new-game"
                aria-label={t(title)}
                aria-describedby={`about-${name}`}
                onClick={() => setMode(name)}
              >
                <span className="mode-tile"><svg className="mode-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg></span>
                <span className="mode-words">
                  <strong>{t(title)}</strong>
                  <small id={`about-${name}`}>{t(text)}</small>
                </span>
              </button>
            ))}
          </div>
          <div id="new-game" role="tabpanel" aria-labelledby={`tab-${mode}`}>
            <Segmented name="size" legend="Board size" options={SIZES} value={size} onChange={setSize} notes={SIZE_NOTES} />
            {mode === 'ai' && size === 9 && (
              <Segmented name="level" legend="Difficulty" options={LEVELS} value={level} onChange={setLevel} />
            )}
            {mode === 'ai' && size !== 9 && (
              <p className="rules-line">{t('On big boards the computer plays at beginner strength.')}</p>
            )}
            {mode !== 'local' && (
              <Segmented name="color" legend="You play" options={COLOURS} value={color} onChange={setColor} />
            )}
            <Segmented name="clock" legend="Clock (minutes + seconds a move)" options={CLOCKS} value={clock} onChange={setClock} notes={CLOCK_NOTES} />
            <Segmented name="scoring" legend="Counting rules (the same for both players)" options={RULES} value={scoring} onChange={setScoring} notes={RULE_NOTES} />
            <details className="rules">
              <summary>
                <span>{t('Game rules')}</span>
                <small>{t('Komi')} {komi === 'usual' ? t('Usual') : komi}</small>
              </summary>
              <Segmented name="komi" legend="Komi" options={KOMIS} value={komi} onChange={setKomi} />
              <Segmented name="score-check" legend="Checking the score" options={SCORE_CHECK} value={scoreCheck} onChange={setScoreCheck} />
              {mode === 'online' && <p className="rules-line">{t('Your friend sees these rules before joining.')}</p>}
            </details>
            <button
              className="start"
              disabled={busy}
              onClick={() =>
                onStart(mode, size, mode === 'local' ? 'black' : color, {
                  scoring,
                  komi: komi === 'usual' ? null : komi,
                  score_check: scoreCheck,
                  ...(mode === 'ai' && size === 9 ? { level } : {}),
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
