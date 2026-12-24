import { useId, useState } from 'react'
import { columnLabel, starPoints } from './board.js'
import { useStoneEffects } from './useStoneEffects.js'
import { t } from './i18n.js'

const CELL = 40

// Draws the grid, stones and click targets as one SVG.
// `ghost` is the colour of the preview stone shown under the mouse (or null).
// `pending` is the stone the player just placed while the AI thinks.
export default function Board({ game, onPlay, disabled, pending, ghost, marked, crop, territory, suggest }) {
  const { size, board } = game
  const lastMove = game.last_move ?? game.ai_move
  const [hover, setHover] = useState(null)
  const goo = `goo-${useId().replace(/:/g, '')}`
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
  const shown = pending
    ? board.map((row, r) =>
        row.map((value, c) =>
          r === pending.row && c === pending.col ? (ghost === 'white' ? -1 : 1) : value,
        ),
      )
    : board
  const { fresh, captured } = useStoneEffects(shown)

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
              className={`${value === 1 ? 'stone-black' : 'stone-white'}${fresh.has(`${r},${c}`) ? ' dropping' : ''}`}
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

      {/* Who holds each empty point: one rounded shape for each side. The filter
          blurs the cells and sharpens them again, which rounds only the corners. */}
      {territory?.length > 0 && (
        <filter id={goo} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur in="SourceGraphic" stdDeviation={CELL * 0.17} />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8" />
        </filter>
      )}
      {territory?.length > 0 &&
        [1, -1].map((colour) => (
          <g key={colour} className={colour === 1 ? 'wash wash-black' : 'wash wash-white'} pointerEvents="none">
            <g filter={`url(#${goo})`}>
              {territory.flatMap((row, r) =>
                row.map((owner, c) =>
                  owner === colour ? (
                    <rect
                      key={`area-${r}-${c}`}
                      data-testid="territory"
                      className={owner === 1 ? 'area-black' : 'area-white'}
                      x={pos(c) - CELL / 2}
                      y={pos(r) - CELL / 2}
                      width={CELL + 0.5}
                      height={CELL + 0.5}
                    />
                  ) : null,
                ),
              )}
            </g>
          </g>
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
