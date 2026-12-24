import { useEffect, useState } from 'react'
import HomeFeed from './HomeFeed.jsx'
import { getPuzzles } from './api.js'
import { ICONS } from './choices.jsx'
import { t } from './i18n.js'

const MODES = [
  ['local', 'Two players, one computer'],
  ['online', 'Play a friend online'],
  ['ai', 'Play the computer'],
]

// The home screen, kept calm: how to play, then today's puzzle, game and news.
export default function Home({ onPlay, onPuzzle, onRecord, error }) {
  const [puzzles, setPuzzles] = useState(null)

  useEffect(() => {
    // The home screen still works if the puzzles cannot be fetched.
    getPuzzles()?.then(setPuzzles).catch(() => {})
  }, [])

  return (
    <>
      <section className="hero">
        <p className="eyebrow">
          <span lang="zh">圍棋</span> · Weiqi
        </p>
        <h2>{t('Play Go with anyone.')}</h2>
        <p>{t('Share a screen, send a friend a link, or challenge the computer. No account needed.')}</p>
        <div className="starts">
          {MODES.map(([mode, label]) => (
            <button key={mode} onClick={() => onPlay(mode)}>
              <svg className="mode-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[mode]}</svg>
              {t(label)}
            </button>
          ))}
        </div>
      </section>

      {error && <p role="alert" className="error">{error}</p>}

      <HomeFeed
        daily={puzzles?.puzzles.find((p) => p.id === puzzles.daily)}
        onPuzzle={onPuzzle}
        onRecord={onRecord}
      />
    </>
  )
}
