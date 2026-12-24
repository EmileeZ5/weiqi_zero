import { useEffect, useState } from 'react'
import { getPuzzles } from './api.js'
import { t } from './i18n.js'
import { solvedIds } from './progress.js'

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Hard', 'Expert', 'Master']

// How far through the puzzle library you are, one bar for each difficulty.
export default function PuzzleProgress() {
  const [puzzles, setPuzzles] = useState([])

  useEffect(() => {
    Promise.resolve(getPuzzles())
      .then((data) => setPuzzles(data?.puzzles ?? []))
      .catch(() => {}) // the rest of the page does not depend on this
  }, [])

  if (!puzzles.length) return null
  const solved = new Set(solvedIds())
  return (
    <section className="progress">
      <h3>{t('Puzzle progress')}</h3>
      {LEVELS.map((level) => {
        const all = puzzles.filter((p) => p.level === level)
        if (!all.length) return null
        const done = all.filter((p) => solved.has(p.id)).length
        return (
          <div className="size-row level-row" key={level}>
            <span>{t(level)}</span>
            <span className="bar" aria-hidden="true"><i style={{ width: `${(100 * done) / all.length}%` }} /></span>
            <small>{done} / {all.length}</small>
          </div>
        )
      })}
    </section>
  )
}
