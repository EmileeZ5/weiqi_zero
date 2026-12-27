import { useState } from 'react'
import { afterMove, columnLabel, starPoints } from './board.js'
import { useStoneEffects } from './useStoneEffects.js'
import { t } from './i18n.js'

const CELL = 40

// Draws the grid, stones and click targets as one SVG.
// `ghost` is the colour of the preview stone shown under the mouse (or null).
// `pending` is the stone the player just placed while the AI thinks.
export default function Board({ game, onPlay, disabled, pending, ghost, marked, crop, territory, suggest, tallying, breaths, labels, numbers }) {
  const { size, board } = game
  const lastMove = game.last_move ?? game.ai_move
  const [hover, setHover] = useState(null)
  const pos = (i) => (i + 1) * CELL
  const span = (size + 1) * CELL
  const indices = [...Array(size).keys()]
  // Show only part of the board. An edge of the real board keeps its labels.
  let viewBox = `0 0 ${span} ${span}`
  if (crop) {
    const start = (first) => (first === 0 ? 0 : pos(first) - CELL / 2)
    const end = (last) => (last === size - 1 ? span : pos(last) + CELL / 2)
    const x = start(crop.left)
    const y = start(crop.top)
    viewBox = `${x} ${y} ${end(crop.left + crop.span - 1) - x} ${end(crop.top + crop.span - 1) - y}`
  }
  const pendingFill = ghost === 'white' ? 'url(#stone-white-fill)' : 'url(#stone-black-fill)'
  // The board as the player sees it, including a stone still waiting for the server.
  const shown = pending ? afterMove(board, pending.row, pending.col, ghost === 'white' ? -1 : 1) : board
  const { fresh, captured } = useStoneEffects(shown)
  // While the game is counted, Black's points light up first and White's second.
  const turn = (owner, r, c) => ({ animationDelay: `${(owner === 1 ? 0.2 : 1.8) + ((r + c) / (2 * size)) * 1.3}s` })

  return (
    <svg className="board" viewBox={viewBox} role="group" aria-label={t('Go board')}>
      <defs>
        <radialGradient id="stone-black-fill" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#5a5a5a" />
          <stop offset="45%" stopColor="#1c1c1c" />
          <stop offset="100%" stopColor="#050505" />
        </radialGradient>
        <radialGradient id="stone-white-fill" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#ecebe4" />
          <stop offset="100%" stopColor="#bdbbb0" />
        </radialGradient>
      </defs>

      {indices.map((i) => (
        <g key={i} className="grid-line">
          <line x1={pos(0)} y1={pos(i)} x2={pos(size - 1)} y2={pos(i)} />
          <line x1={pos(i)} y1={pos(0)} x2={pos(i)} y2={pos(size - 1)} />
        </g>
      ))}
      {starPoints(size).map(([r, c]) => (
        <circle key={`star-${r}-${c}`} cx={pos(c)} cy={pos(r)} r={3.6} className="star" />
      ))}

      {indices.map((i) => (
        <g key={`label-${i}`} className="coord" aria-hidden="true">
          <text x={pos(i)} y={span - CELL * 0.42 + 4} textAnchor="middle">{columnLabel(i)}</text>
          <text x={CELL * 0.42} y={pos(i) + 4} textAnchor="middle">{size - i}</text>
        </g>
      ))}

      {board.flatMap((row, r) =>
        row.map((value, c) =>
          value === 0 ? null : (
            <circle
              key={`stone-${r}-${c}`}
              data-testid="stone"
              style={tallying ? turn(value, r, c) : undefined}
              cx={pos(c)}
              cy={pos(r)}
              r={CELL * 0.47}
              className={`${value === 1 ? 'stone-black' : 'stone-white'}${tallying ? ' tallied' : fresh.has(`${r},${c}`) ? ' dropping' : ''}`}
            />
          ),
        ),
      )}

      {pending && (
        <circle
          data-testid="pending-stone"
          cx={pos(pending.col)}
          cy={pos(pending.row)}
          r={CELL * 0.47}
          fill={pendingFill}
          className="dropping"
        />
      )}

      {captured.map(({ row, col, value }) => (
        <circle
          key={`captured-${row}-${col}`}
          cx={pos(col)}
          cy={pos(row)}
          r={CELL * 0.47}
          className={`dissolving ${value === 1 ? 'stone-black' : 'stone-white'}`}
        />
      ))}

      {/* Who holds each empty point. */}
      {territory?.flatMap((row, r) =>
        row.map((owner, c) =>
          owner === 0 ? null : (
            <rect
              key={`area-${r}-${c}`}
              data-testid="territory"
              className={owner === 1 ? 'area-black' : 'area-white'}
              style={tallying ? turn(owner, r, c) : { animationDelay: `${(r + c) * 0.03}s` }}
              x={pos(c) - CELL * 0.15}
              y={pos(r) - CELL * 0.15}
              width={CELL * 0.3}
              height={CELL * 0.3}
              rx={3}
              pointerEvents="none"
            />
          ),
        ),
      )}

      {/* The empty points a stone can still breathe through. */}
      {breaths?.map(([r, c]) => (
        <rect
          key={`breath-${r}-${c}`}
          data-testid="breath"
          className="breath"
          x={pos(c) - CELL * 0.28}
          y={pos(r) - CELL * 0.28}
          width={CELL * 0.56}
          height={CELL * 0.56}
          rx={5}
          pointerEvents="none"
        />
      ))}

      {suggest && board[suggest[0]][suggest[1]] === 0 && (
        <circle data-testid="suggestion" className="suggest" cx={pos(suggest[1])} cy={pos(suggest[0])} r={CELL * 0.36} />
      )}

      {marked && board[marked[0]][marked[1]] !== 0 && (
        <circle className="marked" cx={pos(marked[1])} cy={pos(marked[0])} r={CELL * 0.24} />
      )}

      {!disabled && ghost && hover && board[hover[0]][hover[1]] === 0 && (
        <circle
          data-testid="ghost-stone"
          cx={pos(hover[1])}
          cy={pos(hover[0])}
          r={CELL * 0.47}
          fill={ghost === 'white' ? 'url(#stone-white-fill)' : 'url(#stone-black-fill)'}
          opacity={0.45}
          pointerEvents="none"
        />
      )}

      {lastMove && !lastMove.is_pass && (
        <circle
          data-testid="last-move"
          cx={pos(lastMove.col)}
          cy={pos(lastMove.row)}
          r={CELL * 0.15}
          className="last-move"
        />
      )}

      {/* The order of a line of moves, written on its stones. */}
      {numbers?.map(({ row, col, text, colour }) => (
        <text
          key={`number-${text}`}
          data-testid="number"
          className={colour === 1 ? 'number-black' : 'number-white'}
          x={pos(col)}
          y={pos(row) + 6}
          textAnchor="middle"
          pointerEvents="none"
        >
          {text}
        </text>
      ))}

      {labels?.map(({ row, col, text }) => {
        // Wider for Chinese, Japanese and Korean characters, and kept on the board.
        const width = [...text].reduce((sum, ch) => sum + (ch > '\u2e80' ? 14 : 7.4), 18)
        const x = Math.min(Math.max(pos(col), width / 2 + 2), span - width / 2 - 2)
        const y = pos(row)
        return (
          <g key={`note-${text}`} className="note" pointerEvents="none">
            <rect x={x - width / 2} y={y - 12} width={width} height={24} rx={12} />
            <text x={x} y={y + 4.5} textAnchor="middle">{text}</text>
          </g>
        )
      })}

      {!disabled &&
        board.flatMap((row, r) =>
          row.map((value, c) =>
            value !== 0 ? null : (
              <rect
                key={`hit-${r}-${c}`}
                role="button"
                aria-label={`point ${r},${c}`}
                className="hit"
                x={pos(c) - CELL / 2}
                y={pos(r) - CELL / 2}
                width={CELL}
                height={CELL}
                onClick={() => onPlay(r, c)}
                onMouseEnter={() => setHover([r, c])}
                onMouseLeave={() => setHover(null)}
              />
            ),
          ),
        )}
    </svg>
  )
}
