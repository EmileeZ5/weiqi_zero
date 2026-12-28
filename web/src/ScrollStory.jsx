import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Board from './Board.jsx'
import MoveSlider from './MoveSlider.jsx'
import LeadGraph from './LeadGraph.jsx'
import PlayButton from './PlayButton.jsx'
import { LEADS } from './leads.js'
import { playOn, replayFrames } from './replay.js'
import { t } from './i18n.js'

const COLUMNS = 'ABCDEFGHJKLMNOPQRST'
const toPoint = (name, size) => [size - Number(name.slice(1)), COLUMNS.indexOf(name[0])]

// The board as it stood before the move in question, with the other line played out.
function playLine(record, frames, section) {
  let board = frames[section.move - 1].board
  let colour = record.moves[section.move - 1].color === 'black' ? 1 : -1
  const numbers = section.line.map((name, at) => {
    const [row, col] = toPoint(name, record.size)
    board = playOn(board, [row, col], colour)
    const number = { row, col, text: String(at + 1), colour }
    colour = -colour
    return number
  })
  return { board, numbers }
}

// A game told as one long read, with a board beside it that keeps up.
export default function ScrollStory({ game, record, start }) {
  const frames = useMemo(() => replayFrames(record), [record])
  const total = frames.length - 1
  const [move, setMove] = useState(0)
  const [line, setLine] = useState(null) // the section whose other line is on the board
  const text = useRef(null)
  const other = line && playLine(record, frames, line)
  const frame = frames[Math.min(move, total)]

  const go = (to) => {
    setLine(null)
    setMove(Math.max(0, Math.min(total, to)))
  }

  // A link to a particular move opens at the part of the story nearest to it.
  useLayoutEffect(() => {
    if (!start) return
    const near = game.sections.reduce((best, each, at) => (Math.abs(each.move - start) < Math.abs(game.sections[best].move - start) ? at : best), 0)
    const narrow = window.matchMedia?.('(max-width: 900px)').matches
    go(game.sections[near].move)
    const top = text.current.children[near].getBoundingClientRect().top + window.scrollY
    document.documentElement.scrollTop = top - window.innerHeight * (narrow ? 0.72 : 0.4) + 8
  }, [game, start, total])

  // Whichever part is being read sets the board.
  useEffect(() => {
    if (!window.IntersectionObserver) return undefined
    // On a narrow screen the board covers the top, so the reading line sits lower.
    const narrow = window.matchMedia?.('(max-width: 900px)').matches
    const watcher = new IntersectionObserver(
      (entries) => {
        const read = entries.find((entry) => entry.isIntersecting)
        if (read) go(game.sections[Number(read.target.dataset.at)].move)
      },
      { rootMargin: narrow ? '-72% 0px -23% 0px' : '-40% 0px -55% 0px' },
    )
    for (const part of text.current.children) watcher.observe(part)
    return () => watcher.disconnect()
  }, [game, total])

  useEffect(() => {
    const onKey = (event) => {
      if (event.target.tagName === 'INPUT') return
      if (event.key === 'ArrowLeft') go(move - 1)
      if (event.key === 'ArrowRight') go(move + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="story scroll-story" lang="en">
      <div className="story-stage">
        <div className="board-wrap">
          <Board
            game={{ size: record.size, board: other ? other.board : frame.board, last_move: other ? null : frame.last }}
            numbers={other?.numbers}
            disabled
          />
        </div>
        <div className="story-controls">
          <button className="secondary" aria-label={t('Previous move')} onClick={() => go(move - 1)}>‹</button>
          <MoveSlider move={move} total={total} onChange={go} />
          <button className="secondary" aria-label={t('Next move')} onClick={() => go(move + 1)}>›</button>
          <PlayButton move={move} total={total} onMove={go} />
        </div>
        {LEADS[game.record] && <LeadGraph leads={LEADS[game.record]} move={move} onPick={go} />}
        <span className="move-count">{other ? `KataGo’s line, instead of move ${line.move}` : t('Move {move} of {total}', { move, total })}</span>
      </div>
      <div className="card story-text">
        <h2>{game.title}</h2>
        <p className="hint">{record.black} (Black) vs {record.white} (White)</p>
        <div ref={text}>
          {game.sections.map((section, at) => (
            <section key={section.title} data-at={at}>
              <h3>{section.title}</h3>
              {section.text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              <div className="story-buttons">
                {section.move > 0 && (
                  <button className="secondary" aria-label={`Show move ${section.move}`} onClick={() => go(section.move)}>
                    Move {section.move}
                  </button>
                )}
                {section.line && (
                  <button
                    className="secondary"
                    aria-label={`KataGo’s line at move ${section.move}`}
                    onClick={() => {
                      setMove(section.move)
                      setLine(section)
                    }}
                  >
                    KataGo’s line
                  </button>
                )}
              </div>
            </section>
          ))}
        </div>
        <p className="hint">{game.source}</p>
        <p className="hint sources">
          {game.sources.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noreferrer">{label}</a>)}
        </p>
      </div>
    </div>
  )
}
