import { t } from './i18n.js'

// Who was ahead after every move: above the line is Black, below it White.
export default function LeadGraph({ leads, move, onPick }) {
  const total = leads.length
  const most = Math.max(10, ...leads.map(Math.abs))
  const y = (lead) => 50 - (lead / most) * 46
  const points = leads.map((lead, at) => `${at + 1},${y(lead).toFixed(1)}`).join(' ')

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width) onPick(Math.round(((event.clientX - box.left) / box.width) * total))
  }
  const now = leads[Math.max(0, move - 1)]

  return (
    <figure className="lead-graph">
      <span className="side-label">{t('Black ahead')}</span>
      <svg viewBox={`0 0 ${total} 100`} preserveAspectRatio="none" role="img" aria-label={t('Who was ahead, move by move')} onClick={pick}>
        <polygon points={`1,50 ${points} ${total},50`} />
        <line className="even" x1="0" x2={total} y1="50" y2="50" />
        <polyline points={points} />
        <line className="now" x1={move} x2={move} y1="0" y2="100" />
      </svg>
      <span className="side-label">{t('White ahead')}</span>
      <figcaption>
        <strong>
          {Math.abs(now) < 0.5
            ? t('The game is even')
            : t(now > 0 ? 'Black ahead by about {points}' : 'White ahead by about {points}', { points: Math.round(Math.abs(now)) })}
        </strong>
        <span>{t('KataGo’s estimate, in points')}</span>
      </figcaption>
    </figure>
  )
}
