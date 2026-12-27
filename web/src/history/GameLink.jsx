// The way into a game from the story: what to look for, and how the board ended.
import Board from '../Board.jsx'
import { useRecord } from './useRecord.js'
import { CHAPTERS } from '../stories.js'

const annotated = CHAPTERS.flatMap((chapter) => chapter.games ?? [])

export function FinalBoard({ record }) {
  const { found, frames } = useRecord(record)
  if (!frames) return null
  const last = frames.at(-1)
  return <Board game={{ size: found.size, board: last.board, last_move: last.last }} disabled />
}

export function GameLink({ featured, onOpen }) {
  const game = annotated.find((known) => known.record === featured.record) ?? { title: featured.title, line: featured.line, sections: [] }
  return (
    <div className="story-games">
      <button onClick={() => onOpen({ record: featured.record, at: featured.at, game })}>
        <span className="story-about"><strong>{game.title}</strong><em>{featured.hook}</em><span className="go">{featured.action} ›</span></span>
        <span className="story-final"><FinalBoard record={featured.record} /><small>Final position</small></span>
      </button>
    </div>
  )
}

// Games side by side as they stood early on: what an opening looked like at the time.
function Opening({ entry, onOpen }) {
  const { found, frames } = useRecord(entry.record)
  const at = frames && Math.min(entry.at, frames.length - 1)
  return (
    <li>
      <button type="button" onClick={() => onOpen({ record: entry.record, game: { title: entry.title, line: entry.note, sections: [] } })}>
        <span className="opening-board">{frames && <Board game={{ size: found.size, board: frames[at].board, last_move: frames[at].last }} disabled />}</span>
        <small>{entry.year} · after {entry.at} moves</small>
        <strong>{entry.title}</strong>
        <span className="note">{entry.note}</span>
        <span className="go">Replay from the start ›</span>
      </button>
    </li>
  )
}

export function Openings({ games, onOpen }) {
  return <ul className="openings">{games.map((entry) => <Opening key={entry.record} entry={entry} onOpen={onOpen} />)}</ul>
}
