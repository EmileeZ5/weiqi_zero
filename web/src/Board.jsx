import { starPoints } from './board.js'

const CELL = 40

// Draws the grid, stones and click targets as one SVG.
// `pending` is the stone the human just placed while the AI thinks.
export default function Board({ game, onPlay, disabled, pending }) {
  const { size, board, ai_move: aiMove } = game
  const pos = (i) => (i + 1) * CELL
  const span = (size + 1) * CELL
  const indices = [...Array(size).keys()]
  const humanFill = game.human === 'black' ? 'var(--black-stone)' : 'var(--white-stone)'

  return (
    <svg className="board" viewBox={`0 0 ${span} ${span}`} role="group" aria-label="Go board">
      <rect width={span} height={span} className="board-wood" />
      {indices.map((i) => (
        <g key={i} className="grid-line">
          <line x1={pos(0)} y1={pos(i)} x2={pos(size - 1)} y2={pos(i)} />
          <line x1={pos(i)} y1={pos(0)} x2={pos(i)} y2={pos(size - 1)} />
        </g>
      ))}
      {starPoints(size).map(([r, c]) => (
        <circle key={`star-${r}-${c}`} cx={pos(c)} cy={pos(r)} r={3.5} className="star" />
      ))}

      {board.flatMap((row, r) =>
        row.map((value, c) =>
          value === 0 ? null : (
            <circle
              key={`stone-${r}-${c}`}
              data-testid="stone"
              cx={pos(c)}
              cy={pos(r)}
              r={CELL * 0.46}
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
          r={CELL * 0.46}
          fill={humanFill}
          opacity={0.6}
        />
      )}

      {aiMove && !aiMove.is_pass && (
        <circle
          cx={pos(aiMove.col)}
          cy={pos(aiMove.row)}
          r={CELL * 0.14}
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
              />
            ),
          ),
        )}
    </svg>
  )
}
