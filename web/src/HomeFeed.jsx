import { useEffect, useState } from 'react'
import KeyArt from './KeyArt.jsx'
import MiniBoard from './MiniBoard.jsx'
import { getNews } from './api.js'
import { locale, puzzleName, t } from './i18n.js'

const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { dateStyle: 'medium' })

// Today's puzzle, how far you have got and the headlines.
export default function HomeFeed({ daily, progress, onPuzzle }) {
  const [news, setNews] = useState(null)
  useEffect(() => {
    // Each part is optional: the page still works without it.
    getNews()?.then(setNews).catch(() => setNews([]))
  }, [])

  return (
    <div className="feed">
      <div className="today-pair">
        <button className="card tile featured tilt" onClick={() => onPuzzle(daily?.id ?? null)}>
          {daily && <MiniBoard board={daily.board} />}
          <span>
            <small>{t('Daily puzzle')}</small>
            <strong>{daily ? puzzleName(daily.title) : t('A new problem every day')}</strong>
            {daily && <small>{t(daily.level)}</small>}
          </span>
        </button>
        {progress && (
          <button className="card tile featured tilt" onClick={() => onPuzzle(null)}>
            <span className="ring" style={{ '--share': progress.solved / Math.max(1, progress.total) }}>
              <b>{progress.solved}</b>
            </span>
            <span>
              <small>{t('Your progress')}</small>
              <strong>{t('{solved} of {total} solved', progress)}</strong>
              <small>{t('{n} day streak', { n: progress.streak })}</small>
            </span>
          </button>
        )}
      </div>

      <div className={news?.length > 0 ? 'news-row' : 'news-row alone'}>
      <figure className="art tilt gentle">
        <KeyArt />
      </figure>
      {news?.length > 0 && (
        <section className="news card tilt gentle" aria-labelledby="news-title">
          <h3 id="news-title">{t('Go news')}</h3>
          <ul>
            {news.slice(0, 5).map((item) => (
              <li key={item.link}>
                <a href={item.link} target="_blank" rel="noreferrer">{item.title}</a>
                <span>{item.source} · {day(item.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
    </div>
  )
}
