import { useEffect, useState } from 'react'
import HomeFeed from './HomeFeed.jsx'
import LiveBoard from './LiveBoard.jsx'
import { tiltLeave, tiltMove } from './tilt.js'
import { getPuzzles, getRecord, getRecords } from './api.js'
import { ICONS } from './choices.jsx'
import { solvedIds, streak } from './progress.js'
import { t } from './i18n.js'

const MODES = [
  ['local', 'Two players, one computer'],
  ['online', 'Play a friend online'],
  ['ai', 'Play the computer'],
]

const dayNumber = () => Math.floor(Date.now() / 86_400_000)

// How to play beside a famous game in motion, then today's puzzle, progress and news.
export default function Home({ onPlay, onPuzzle, onRecord, error }) {
  const [puzzles, setPuzzles] = useState(null)
  const [game, setGame] = useState(null)

  useEffect(() => {
    // The home screen still works if the puzzles cannot be fetched.
    getPuzzles()?.then(setPuzzles).catch(() => {})
    getRecords()
      ?.then(async (records) => {
        if (records.length === 0) return
        const { id } = records[dayNumber() % records.length]
        setGame({ ...(await getRecord(id)), id })
      })
      .catch(() => {})
  }, [])

  return (
    <div className="home" onPointerMove={tiltMove} onPointerOut={tiltLeave}>
      <section className={game ? 'hero split' : 'hero'}>
        <div className="pitch">
        <p className="eyebrow">
          <span lang="zh">圍棋</span> · Weiqi
        </p>
        <h2>{t('Play Go with anyone.')}</h2>
        <p>{t('Share a screen, send a friend a link, or challenge the computer. No account needed.')}</p>
        <div className="starts">
          {MODES.map(([mode, label]) => (
            <button key={mode} className="tilt" onClick={() => onPlay(mode)}>
              <svg className="mode-icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[mode]}</svg>
              {t(label)}
            </button>
          ))}
        </div>
        </div>
        {game && <LiveBoard replay={game} onOpen={() => onRecord(game.id)} />}
      </section>

      {error && <p role="alert" className="error">{error}</p>}

      <HomeFeed
        daily={puzzles?.puzzles.find((p) => p.id === puzzles.daily)}
        onPuzzle={onPuzzle}
        progress={puzzles && { solved: solvedIds().length, total: puzzles.puzzles.length, streak: streak() }}
      />
    </div>
  )
}
