// A game without commentary: the board, a slider, and the neighbouring games in whatever list it came from.
import { useEffect, useState } from 'react'
import Board from '../Board.jsx'
import MoveSlider from '../MoveSlider.jsx'
import PlayButton from '../PlayButton.jsx'
import { useRecord } from './useRecord.js'
import { downloadSgf } from '../sgf.js'
import { t } from '../i18n.js'

export default function GameScreen({ open, onBack, onOpen }) {
  const { found, frames, failed } = useRecord(open.record, open.library)
  const [move, setMove] = useState(open.at ?? 0)
  const total = frames ? frames.length - 1 : 0
  const now = Math.min(move, total)
  const go = (to) => setMove(Math.max(0, Math.min(total, to)))
  const at = open.list?.findIndex((each) => each.id === open.library)
  const listed = open.list?.[at]

  useEffect(() => {
    const key = (event) => {
      if (['INPUT', 'SELECT'].includes(event.target.tagName)) return
      if (event.key === 'ArrowLeft') go(now - 1)
      if (event.key === 'ArrowRight') go(now + 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const title = listed ? `${listed.black} v ${listed.white}` : open.game.title
  const about = listed ? [listed.date, listed.result, listed.event, `${listed.moves} moves`].filter(Boolean).join(' · ') : open.game.line
  return (
    <div className="card game-screen" lang="en">
      <div className="game-top">
        <button className="link back" onClick={onBack}>{t('← Back to the chapter')}</button>
        <span>
          {listed && (
            <>
              <button className="secondary" disabled={at === 0} onClick={() => onOpen({ library: open.list[at - 1].id, list: open.list })}>‹ Earlier game</button>
              <button className="secondary" disabled={at === open.list.length - 1} onClick={() => onOpen({ library: open.list[at + 1].id, list: open.list })}>Later game ›</button>
            </>
          )}
          {found && <button className="secondary" onClick={() => downloadSgf(found)}>{t('Download SGF')}</button>}
        </span>
      </div>
      <h2>{title}</h2>
      <p className="hint">{about}</p>
      <div className="game-board">
        {frames ? (
          <>
            <Board game={{ size: found.size, board: frames[now].board, last_move: frames[now].last }} disabled />
            <div className="story-controls">
              <button className="secondary" aria-label={t('Previous move')} onClick={() => go(now - 1)}>‹</button>
              <MoveSlider move={now} total={total} onChange={go} />
              <button className="secondary" aria-label={t('Next move')} onClick={() => go(now + 1)}>›</button>
              <PlayButton key={open.record ?? open.library} move={now} total={total} onMove={go} />
            </div>
            <p className="hint">{found.black} (Black) · {found.white} (White) · Move {now} of {total}</p>
          </>
        ) : <p>{failed ? 'The game could not be loaded.' : 'Loading the game…'}</p>}
      </div>
    </div>
  )
}
