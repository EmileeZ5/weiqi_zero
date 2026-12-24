import { useEffect, useRef, useState } from 'react'
import { playClack } from './sound.js'
import { stoneChanges } from './stones.js'

// Watches the board and reports which stones are new (to drop them in) and
// which were just captured (to fade them out). A new stone also makes a sound.
export function useStoneEffects(grid) {
  const before = useRef(null)
  const [fresh, setFresh] = useState(new Set())
  const [captured, setCaptured] = useState([])
  const signature = grid.map((row) => row.join()).join(';')

  useEffect(() => {
    const changes = stoneChanges(before.current, grid)
    before.current = grid
    if (changes.placed.length === 0 && changes.captured.length === 0) return
    if (changes.placed.length > 0) playClack()
    setFresh(new Set(changes.placed.map(({ row, col }) => `${row},${col}`)))
    setCaptured(changes.captured)
    // `grid` is a new array on every render; its contents are what matter.
  }, [signature])

  return { fresh, captured }
}
