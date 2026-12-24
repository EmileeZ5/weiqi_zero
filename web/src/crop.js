// Which part of the board a puzzle needs: the stones and a little space round them,
// kept square so every puzzle is shown at the same shape.
export function cropToStones(board, margin = 2) {
  const size = board.length
  const stones = board.flatMap((row, r) => row.flatMap((v, c) => (v ? [[r, c]] : [])))
  if (stones.length === 0) return { top: 0, left: 0, span: size }
  const rows = stones.map(([r]) => r)
  const cols = stones.map(([, c]) => c)
  const range = (values) => [
    Math.max(0, Math.min(...values) - margin),
    Math.min(size - 1, Math.max(...values) + margin),
  ]
  const [top, bottom] = range(rows)
  const [left, right] = range(cols)
  const span = Math.max(bottom - top, right - left) + 1
  // Grow the shorter side, without running off the board.
  const fit = (start) => Math.max(0, Math.min(start, size - span))
  return { top: fit(top), left: fit(left), span }
}
