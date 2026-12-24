import { t } from './i18n.js'

// How the score adds up, row by row. With `reveal`, the rows arrive one at a time.
export default function Count({ game, reveal }) {
  const { detail, komi, scoring } = game
  const rows = [
    scoring === 'japanese' ? ['Captures', 'captures'] : ['Stones', 'stones'],
    ['Territory', 'territory'],
  ]
  const black = detail.black.total
  const white = detail.white.total + komi
  const delay = (step) => ({ animationDelay: `${0.6 + step * 0.55}s` })

  return (
    <div className={reveal ? 'count reveal' : 'count'}>
      <table>
        <thead>
          <tr><th /><th>{t('Black')}</th><th>{t('White')}</th></tr>
        </thead>
        <tbody>
          {rows.map(([label, key], step) => (
            <tr key={key} style={delay(step)}>
              <th>{t(label)}</th><td>{detail.black[key]}</td><td>{detail.white[key]}</td>
            </tr>
          ))}
          <tr style={delay(2)}>
            <th>{t('Komi')}</th><td>0</td><td>{komi}</td>
          </tr>
          <tr className="total" style={delay(3)}>
            <th>{t('Total')}</th><td>{black}</td><td>{white}</td>
          </tr>
        </tbody>
      </table>
      <div className="share" style={delay(4)} aria-hidden="true">
        <i style={{ width: `${(100 * black) / (black + white)}%` }} />
      </div>
      {reveal && <p className="margin" style={delay(4)}>{t('{colour} wins by {points}', { colour: t(black > white ? 'Black' : 'White'), points: Math.abs(black - white) })}</p>}
    </div>
  )
}
