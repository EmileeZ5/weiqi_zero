// What changed between two boards (lists of rows of 1, -1 and 0).
export function stoneChanges(before, after) {
  const changes = { placed: [], captured: [] }
  if (!before || before.length !== after.length) return changes
  after.forEach((row, r) =>
    row.forEach((value, c) => {
      const was = before[r][c]
      if (value === was) return
      if (was !== 0) changes.captured.push({ row: r, col: c, value: was })
      if (value !== 0) changes.placed.push({ row: r, col: c, value })
    }),
  )
  return changes
}
