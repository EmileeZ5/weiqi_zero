import { t } from './i18n.js'

// Ranked play is not open yet, and the page says so plainly.
export default function Leaderboard() {
  return (
    <div className="account">
      <section className="card soon">
        <p className="eyebrow">{t('Coming soon')}</p>
        <h2>{t('Ranked play')}</h2>
        <p>{t('Ratings and the leaderboard are not open yet. Play as much as you like in the meantime.')}</p>
      </section>
    </div>
  )
}
