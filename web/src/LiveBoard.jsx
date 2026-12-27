import { yearOf } from './sgf.js'
import { useEffect, useMemo, useState } from 'react'
import { replayFrames } from './replay.js'
import { useSettings } from './settings.js'
import { t } from './i18n.js'

const PACE = 900 // milliseconds a move
const STILL = 80 // the position shown when animations are off

const stars = (size) => {
  const at = size === 19 ? [3, 9, 15] : size === 13 ? [3, 6, 9] : [2, 4, 6]
  return at.flatMap((r) => at.map((c) => [r, c]))
}

// A famous game playing itself out, silently. Click it to study the game.
export default function LiveBoard({ replay, onOpen }) {
  const frames = useMemo(() => replayFrames(replay), [replay])
  const { animations } = useSettings()
  const moving = animations && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [move, setMove] = useState(0)

  useEffect(() => {
    if (!moving) return undefined
    const timer = setInterval(() => {
      if (!document.hidden) setMove((m) => (m + 1) % frames.length)
    }, PACE)
    return () => clearInterval(timer)
  }, [moving, frames.length])

  const shown = moving ? Math.min(move, frames.length - 1) : Math.min(STILL, frames.length - 1)
  const { board, last } = frames[shown]
  const size = replay.size
  const lines = [...Array(size).keys()]

  return (
    <button className="live tilt" onClick={onOpen} aria-label={`${t('Game of the day')}: ${replay.black} vs ${replay.white}`}>
      <svg viewBox={`-1 -1 ${size + 1} ${size + 1}`} aria-hidden="true">
        {lines.map((i) => (
          <path key={i} d={`M0 ${i}H${size - 1}M${i} 0V${size - 1}`} />
        ))}
        {stars(size).map(([r, c]) => (
          <circle key={`${r}-${c}`} className="star" cx={c} cy={r} r="0.11" />
        ))}
        {board.flatMap((row, r) =>
          row.map((value, c) =>
            value ? (
              <circle key={`${r}-${c}-${value}`} className={value === 1 ? 'b' : 'w'} cx={c} cy={r} r="0.47" />
            ) : null,
          ),
        )}
        {last && <circle className="now" cx={last.col} cy={last.row} r="0.18" />}
      </svg>
      <span className="caption">
        <small>{t('Game of the day')}</small>
        <strong>{replay.black} vs {replay.white}</strong>
        <small>{yearOf(replay.date)} · {t('Move {n}', { n: shown })}</small>
      </span>
    </button>
  )
}
