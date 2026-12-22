import { useState } from 'react'
import { columnLabel, starPoints } from './board.js'

const CELL = 40

// Draws the grid, stones and click targets as one SVG.
// `ghost` is the colour of the preview stone shown under the mouse (or null).
// `pending` is the stone the player just placed while the AI thinks.
export default function Board({ game, onPlay, disabled, pending, ghost }) {
  const { size, board } = game
  const lastMove = game.last_move ?? game.ai_move
  const [hover, setHover] = useState(null)
  const pos = (i) => (i + 1) * CELL
  const span = (size + 1) * CELL
  const indices = [...Array(size).keys()]
  const pendingFill = ghost === 'white' ? 'url(#stone-white-fill)' : 'url(#stone-black-fill)'

  return (
    <svg className="board" viewBox={`0 0 ${span} ${span}`} role="group" aria-label="Go board">
      <defs>
        <linearGradient id="wood-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--wood-light)" />
          <stop offset="100%" stopColor="var(--wood-dark)" />
        </linearGradient>
        <pattern id="wood-grain" width="100" height="7" patternUnits="userSpaceOnUse">
          <path d="M0 3.5 Q25 1.5 50 3.5 T100 3.5" className="grain" />
        </pattern>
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

      <rect width={span} height={span} className="board-wood" fill="url(#wood-fill)" />
      <rect width={span} height={span} fill="url(#wood-grain)" opacity="0.5" />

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
          <text x={pos(i)} y={CELL * 0.42} textAnchor="middle">{columnLabel(i)}</text>
          <text x={pos(i)} y={span - CELL * 0.42 + 4} textAnchor="middle">{columnLabel(i)}</text>
          <text x={CELL * 0.42} y={pos(i) + 4} textAnchor="middle">{size - i}</text>
          <text x={span - CELL * 0.42} y={pos(i) + 4} textAnchor="middle">{size - i}</text>
        </g>
      ))}

      {board.flatMap((row, r) =>
        row.map((value, c) =>
          value === 0 ? null : (
            <circle
              key={`stone-${r}-${c}`}
              data-testid="stone"
              cx={pos(c)}
              cy={pos(r)}
              r={CELL * 0.47}
              className={value === 1 ? 'stone-black' : 'stone-white'}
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
          opacity={0.6}
        />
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
