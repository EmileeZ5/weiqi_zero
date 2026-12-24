import { useEffect, useState } from 'react'
import MiniBoard from './MiniBoard.jsx'
import { getNews, getRecord, getRecords } from './api.js'
import { replayFrames } from './replay.js'
import { locale, puzzleName, t } from './i18n.js'

const dayNumber = () => Math.floor(Date.now() / 86_400_000)
const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { dateStyle: 'medium' })
const MOVE = 80 // how far into the game the picture is taken

// Something new each day: a puzzle, a famous game and the headlines.
export default function HomeFeed({ daily, onPuzzle, onRecord }) {
  const [news, setNews] = useState(null)
  const [game, setGame] = useState(null)

  useEffect(() => {
    // Each part is optional: the page still works without it.
    getNews()?.then(setNews).catch(() => setNews([]))
    getRecords()
      ?.then(async (records) => {
        if (records.length === 0) return
        const { id } = records[dayNumber() % records.length]
        const replay = await getRecord(id)
        const frames = replayFrames(replay)
        setGame({ ...replay, id, board: frames[Math.min(MOVE, frames.length - 1)].board })
      })
      .catch(() => {})
  }, [])

  return (
    <div className="feed">
      <div className="today-pair">
        <button className="card tile featured" onClick={() => onPuzzle(daily?.id ?? null)}>
          {daily && <MiniBoard board={daily.board} />}
          <span>
            <small>{t('Daily puzzle')}</small>
            <strong>{daily ? puzzleName(daily.title) : t('A new problem every day')}</strong>
            {daily && <small>{t(daily.level)}</small>}
          </span>
        </button>
        {game && (
          <button className="card tile featured" onClick={() => onRecord(game.id)}>
            <MiniBoard board={game.board} />
            <span>
              <small>{t('Game of the day')}</small>
              <strong>{game.black} vs {game.white}</strong>
              <small>{game.date}</small>
            </span>
          </button>
        )}
      </div>

      {news?.length > 0 && (
        <section className="news" aria-labelledby="news-title">
          <h3 id="news-title">{t('Go news')}</h3>
          <ul>
            {news.slice(0, 3).map((item) => (
              <li key={item.link}>
                <a href={item.link} target="_blank" rel="noreferrer">{item.title}</a>
                <span>{item.source} · {day(item.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
