import { useEffect, useMemo, useState } from 'react'
import Board from './Board.jsx'
import SaveGame from './SaveGame.jsx'
import MoveSlider from './MoveSlider.jsx'
import { replayFrames } from './replay.js'
import LeadGraph from './LeadGraph.jsx'
import PlayButton from './PlayButton.jsx'
import { useAnalysis } from './useAnalysis.js'
import { columnLabel } from './board.js'
import { t } from './i18n.js'

// "What was played, and what would have been better", in words.
function verdict(replay, move, { best, loss }) {
  const { color, point } = replay.moves[move - 1]
  const name = (at) => (at ? `${columnLabel(at[1])}${replay.size - at[0]}` : t('a pass'))
  const values = { played: name(point), best: name(best), points: Math.round(loss) }
  if (loss < 1) return t(color === 'black' ? 'Black played {played}, which was as good as any move.' : 'White played {played}, which was as good as any move.', values)
  return t(color === 'black' ? 'Black played {played}. KataGo preferred {best}, about {points} points better.' : 'White played {played}. KataGo preferred {best}, about {points} points better.', values)
}

// Step through a finished game with buttons, the slider or the arrow keys.
export default function ReplayViewer({ replay, onClose, closeLabel = '← All games' }) {
  const frames = useMemo(() => replayFrames(replay), [replay])
  const total = frames.length - 1
  const [move, setMove] = useState(0)
  const frame = frames[Math.min(move, total)]
  const { leads, error, busy, mistakes, checking, reviews, asked, asking, start, ask } = useAnalysis(replay)
  // One of your own games with no result yet is still being played.
  const finished = !(replay.id && !replay.result)
  // What was suggested instead of the move about to be played, if it was asked for.
  const review = asked === move + 1 ? reviews?.[asked] : null
  const better = review && review.loss >= 1

  const go = (next) => {
    setMove((current) => Math.max(0, Math.min(total, next(current))))
  }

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
        <Board game={{ size: replay.size, board: frame.board, last_move: frame.last }} suggest={better ? review.best : null} disabled />
      </div>
      <aside className="card side">
        <button className="link back" onClick={onClose}>{t(closeLabel)}</button>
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
        <MoveSlider move={move} total={total} onChange={(to) => go(() => to)} />
        <div className="replay-controls">
          {control(t('First move'), '⏮︎', () => go(() => 0))}
          {control(t('Previous move'), '‹', () => go((n) => n - 1))}
          <PlayButton key={`${replay.id}-${total}`} move={Math.min(move, total)} total={total} onMove={setMove} />
          {control(t('Next move'), '›', () => go((n) => n + 1))}
          {control(t('Last move'), '⏭︎', () => go(() => total))}
        </div>
        <p className="hint">
          {t('Captured: Black {black}, White {white}', frame.captures)}
        </p>
        {finished && total > 0 && !leads && (
          <button className="secondary" onClick={start} disabled={busy}>{t(busy ? 'Analysing…' : 'Analyse game')}</button>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {leads && <LeadGraph leads={leads} move={move} onPick={(to) => go(() => to)} />}
        {leads && (
          <section className="mistakes">
            <h3>{t('Key mistakes')}</h3>
            <ul>
              {mistakes.map(({ move: at, loss }) => {
                const black = replay.moves[at - 1].color === 'black'
                const words = t(black ? 'Move {move}: Black lost about {points}' : 'Move {move}: White lost about {points}', { move: at, points: Math.round(loss) })
                return (
                  <li key={at}>
                    <button
                      className="secondary"
                      aria-label={words}
                      title={words}
                      aria-current={asked === at && move === at - 1}
                      onClick={() => {
                        go(() => at - 1)
                        ask(at)
                      }}
                    >
                      <span className={black ? 'dot black' : 'dot white'} />
                      {at}
                      <small>−{Math.round(loss)}</small>
                    </button>
                  </li>
                )
              })}
              {checking && <li className="hint">{t('Checking for mistakes…')}</li>}
              {!checking && !error && mistakes.length === 0 && <li className="hint">{t('No big mistakes found.')}</li>}
            </ul>
            {/* One slot of a set height, so that nothing below or above it moves. */}
            <div className="better">
              {review ? <p role="status">{verdict(replay, asked, review)}</p> : (
                <button className="link" onClick={() => ask(move + 1)} disabled={move >= total || asking === move + 1}>
                  {t(asking === move + 1 ? 'Looking…' : 'Show a better move')}
                </button>
              )}
            </div>
          </section>
        )}
        {finished && <SaveGame replay={replay} linkId={replay.id} />}
      </aside>
    </div>
  )
}
