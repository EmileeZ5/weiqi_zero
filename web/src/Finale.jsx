import { useEffect, useState } from 'react'
import { capitalise, statusText } from './board.js'
import { useSettings } from './settings.js'
import { t } from './i18n.js'

// When each step begins, in milliseconds. The board lights up first (Black's
// points, then White's: see Board.jsx) with nothing in the way; only then does
// the card appear: Black's total, White's, the komi and the winner.
const STEPS = [2900, 3100, 3700, 4600, 5300]

// A number that climbs from nothing to its total once `on`.
function Climbing({ value, on, still }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!on || still) return undefined
    const start = Date.now()
    const timer = setInterval(() => {
      const share = Math.min(1, (Date.now() - start) / 700)
      setShown(share === 1 ? value : Math.floor(value * share))
      if (share === 1) clearInterval(timer)
    }, 50)
    return () => clearInterval(timer)
  }, [value, on, still])
  return still ? value : on ? shown : 0
}

// The end of a game, played out over the board: each side is counted, White's
// komi is added, and the winner is named.
export default function Finale({ game, onClose }) {
  const { animations } = useSettings()
  const still = !animations || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const counted = !game.resigned && !game.drawn && Boolean(game.detail)
  const [step, setStep] = useState(still || !counted ? STEPS.length : 0)

  useEffect(() => {
    if (still || !counted) return undefined
    const timers = STEPS.map((after, i) => setTimeout(() => setStep(i + 1), after))
    return () => timers.forEach(clearTimeout)
  }, [still, counted])

  const black = counted ? game.detail.black.total : 0
  const white = counted ? game.detail.white.total : 0
  const lead = Math.abs(black - white - game.komi)
  const done = step >= STEPS.length
  const winner = counted ? t(capitalise(game.winner)) : ''

  const side = (colour, total, on, extra) => (
    <div className={`finale-side${done && game.winner === colour ? ' ahead' : ''}`}>
      <span className={`dot dot-${colour}`} aria-hidden="true" />
      <small>{t(capitalise(colour))}</small>
      <strong>
        {extra ? total : <Climbing value={total} on={on} still={still} />}
      </strong>
      <em>{extra}</em>
    </div>
  )

  if (step === 0) return null // the board is still being counted

  return (
    <div className={done ? 'finale done' : 'finale'} role="dialog" aria-label={t('Final score')}>
      {counted && (
        <div className="finale-totals">
          {side('black', black, step >= 2)}
          {step >= 4 ? side('white', white + game.komi, true, `${t('Komi')} +${game.komi}`) : side('white', white, step >= 3)}
        </div>
      )}
      <p className="finale-winner" aria-live="polite">
        {!done ? t('Counting…') : counted ? t('{colour} wins by {points}', { colour: winner, points: lead }) : statusText(game)}
      </p>
      <button className="secondary" onClick={onClose}>{t('See the board')}</button>
    </div>
  )
}
