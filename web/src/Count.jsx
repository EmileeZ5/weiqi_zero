import { useEffect, useState } from 'react'
import { useSettings } from './settings.js'
import { t } from './i18n.js'

// A total that climbs to its value while the rows arrive.
function Rising({ value, on }) {
  const [shown, setShown] = useState(on ? 0 : value)

  useEffect(() => {
    if (!on) {
      setShown(value)
      return undefined
    }
    const start = Date.now()
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - start) / 2200)
      // Whole numbers on the way up; the exact total, halves and all, at the end.
      setShown(progress === 1 ? value : Math.floor(value * progress))
      if (progress === 1) clearInterval(timer)
    }, 50)
    return () => clearInterval(timer)
  }, [value, on])

  return shown
}

// How the score adds up: the two totals facing each other, then where they came
// from. With `reveal`, it is counted out in front of you.
export default function Count({ game, reveal }) {
  const { detail, komi, scoring } = game
  const { animations } = useSettings()
  const counting = Boolean(reveal) && animations && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const black = detail.black.total
  const white = detail.white.total + komi
  const lead = Math.abs(black - white)
  const leader = black > white ? 'Black' : 'White'
  const rows = [
    ['Territory', detail.black.territory, detail.white.territory],
    scoring === 'japanese'
      ? ['Captures', detail.black.captures, detail.white.captures]
      : ['Stones', detail.black.stones, detail.white.stones],
    ['Komi', 0, komi],
  ]
  const delay = (step) => ({ animationDelay: `${0.4 + step * 0.45}s` })
  const side = (colour, total) => (
    <div className={leader === colour ? `side-total ${colour.toLowerCase()} ahead` : `side-total ${colour.toLowerCase()}`}>
      <span className={`dot dot-${colour.toLowerCase()}`} aria-hidden="true" />
      <small>{t(colour)}</small>
      <strong><Rising value={total} on={counting} /></strong>
    </div>
  )

  return (
    <div className={counting ? 'count reveal' : 'count'}>
      <div className="totals">
        {side('Black', black)}
        {side('White', white)}
      </div>
      <div className="share" aria-hidden="true">
        <i style={{ width: `${(100 * black) / Math.max(1, black + white)}%` }} />
        <b />
      </div>
      <table>
        <thead className="sr-only">
          <tr><th>{t('Black')}</th><th /><th>{t('White')}</th></tr>
        </thead>
        <tbody>
          {rows.map(([label, mine, theirs], step) => (
            <tr key={label} style={delay(step)}>
              <td>{mine}</td><th>{t(label)}</th><td>{theirs}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={reveal ? 'margin winner' : 'margin'} style={delay(4)}>
        {reveal
          ? t('{colour} wins by {points}', { colour: t(leader), points: lead })
          : t('{colour} leads by {points}', { colour: t(leader), points: lead })}
      </p>
    </div>
  )
}
