import { cropToStones } from './crop.js'

// A small picture of a puzzle position, for the list.
export default function MiniBoard({ board, target }) {
  const { top, left, span } = cropToStones(board, 1)
  const size = board.length
  const lines = [...Array(span).keys()]
  return (
    <svg className="mini-board" viewBox={`-0.6 -0.6 ${span + 0.2} ${span + 0.2}`} aria-hidden="true">
      {lines.map((i) => (
        <path
          key={i}
          d={`M${left === 0 ? 0 : -0.6} ${i}H${left + span === size ? span - 1 : span - 0.4}M${i} ${top === 0 ? 0 : -0.6}V${top + span === size ? span - 1 : span - 0.4}`}
        />
      ))}
      {lines.flatMap((r) =>
        lines.map((c) => {
          const value = board[top + r][left + c]
          return value ? (
            <circle key={`${r}-${c}`} cx={c} cy={r} r="0.46" className={value === 1 ? 'b' : 'w'} />
          ) : null
        }),
      )}
      {target && <circle className="mark" cx={target[1] - left} cy={target[0] - top} r="0.2" />}
    </svg>
  )
}
