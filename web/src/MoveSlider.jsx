import { t } from './i18n.js'

// The bar for stepping through a game. It is gold only as far as the game has got,
// so at move 0 none of it is (the browser's own slider always colours a stub).
export default function MoveSlider({ move, total, onChange }) {
  return (
    <input
      type="range"
      className="move-slider"
      aria-label={t('Move number')}
      min="0"
      max={total}
      value={move}
      style={{ '--done': `${total ? (move / total) * 100 : 0}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}
