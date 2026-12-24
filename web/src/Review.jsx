import { useEffect, useState } from 'react'
import { analyse, getAnalysisStatus } from './api.js'
import { columnLabel } from './board.js'
import { t } from './i18n.js'

const LABELS = {
  best: 'Best move',
  good: 'Good move',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder',
}
const COUNTED = ['best', 'inaccuracy', 'mistake', 'blunder']
const WIDTH = 300
const HEIGHT = 90

export const pointName = (point, size) => (point ? `${columnLabel(point[1])}${size - point[0]}` : t('Pass'))

// Black's chance of winning after every move. Click anywhere to go there.
function Graph({ positions, move, onJump }) {
  const last = positions.length - 1
  const x = (i) => (i / last) * WIDTH
  const line = positions.map((p, i) => `${x(i)},${(1 - p.winrate) * HEIGHT}`).join(' ')
  return (
    <svg
      className="graph"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={t('Black’s chance of winning, move by move')}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect()
        onJump(Math.round(((event.clientX - box.left) / box.width) * last))
      }}
    >
      <rect width={WIDTH} height={HEIGHT} className="graph-white" />
      <polygon points={`0,${HEIGHT} ${line} ${WIDTH},${HEIGHT}`} className="graph-black" />
      <line x1="0" x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} className="graph-middle" />
      <line x1={x(move)} x2={x(move)} y1="0" y2={HEIGHT} className="graph-now" />
    </svg>
  )
}

// The engine's review of a game. `onResult` hands the better move up to the board.
export default function Review({ replay, move, onJump, result, onResult }) {
  const [available, setAvailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    // Without an engine on the server there is simply no button.
    getAnalysisStatus()?.then((status) => setAvailable(status.available)).catch(() => {})
  }, [])

  if (!available || replay.moves.length === 0 || replay.moves.length > 400) return null

  if (!result) {
    return (
      <div className="review">
        <button
          disabled={busy}
          onClick={() => {
            setBusy(true)
            setError(null)
            analyse(replay)
              .then(onResult)
              .catch((e) => setError(e.message))
              .finally(() => setBusy(false))
          }}
        >
          {t(busy ? 'Reading the game…' : 'Game review')}
        </button>
        {busy && <p className="hint">{t('A long game can take half a minute.')}</p>}
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    )
  }

  const verdict = move > 0 ? result.verdicts[move - 1] : null
  const better = move > 0 && verdict.label !== 'best' ? result.positions[move - 1].best : null
  const { lead } = result.positions[move]
  const worst = result.verdicts
    .map((v, i) => ({ ...v, number: i + 1 }))
    .filter((v) => v.label === 'blunder' || v.label === 'mistake')
    .sort((a, b) => b.loss - a.loss)
    .slice(0, 4)

  return (
    <div className="review">
      <p className="lead">{t('{colour} leads by {points}', { colour: t(lead >= 0 ? 'Black' : 'White'), points: Math.abs(lead).toFixed(1) })}</p>
      <Graph positions={result.positions} move={move} onJump={onJump} />
      {verdict && (
        <p className={`verdict-line ${verdict.label}`}>
          <strong>{t(LABELS[verdict.label])}</strong>
          {verdict.loss > 0 && ` −${verdict.loss}`}
          {better && <span> · {t('Better: {point}', { point: pointName(better, replay.size) })}</span>}
        </p>
      )}
      <table className="accuracy">
        <thead>
          <tr><th /><th>{t('Black')}</th><th>{t('White')}</th></tr>
        </thead>
        <tbody>
          <tr className="big"><th>{t('Accuracy')}</th><td>{result.black.accuracy}</td><td>{result.white.accuracy}</td></tr>
          {COUNTED.map((label) => (
            <tr key={label} className={label}>
              <th>{t(LABELS[label])}</th>
              <td>{result.black.counts[label] ?? 0}</td>
              <td>{result.white.counts[label] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {worst.length > 0 && (
        <div className="moments">
          <small>{t('Turning points')}</small>
          {worst.map((v) => (
            <button key={v.number} className={`secondary ${v.label}`} onClick={() => onJump(v.number)}>
              {t('Move {n}', { n: v.number })} <b>−{v.loss}</b>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
