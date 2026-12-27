import { useEffect, useRef, useState } from 'react'
import { t } from './i18n.js'

const STEP_MS = 900
const SPEEDS = [1, 2, 4, 8]

// Plays a game through by itself, with a second button to choose how fast.
// Moving by any other means pauses it.
export default function PlayButton({ move, total, onMove }) {
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const expected = useRef(move) // the move this button last put on the board
  // Callers make a new onMove on each render, which must not restart the wait.
  const step = useRef(onMove)
  step.current = onMove

  useEffect(() => {
    if (!playing) return undefined
    if (move !== expected.current || move >= total) {
      setPlaying(false)
      return undefined
    }
    const timer = setTimeout(() => {
      expected.current = move + 1
      step.current(move + 1)
    }, STEP_MS / speed)
    return () => clearTimeout(timer)
  }, [playing, move, total, speed])

  return (
    <>
      <button
        className="play-moves"
        onClick={() => {
          if (!playing) {
            expected.current = move >= total ? 0 : move
            if (move >= total) onMove(0)
          }
          setPlaying(!playing)
        }}
      >
        {t(playing ? 'Pause' : 'Play')}
      </button>
      <button
        type="button"
        className="secondary play-speed"
        title={t('Playback speed')}
        aria-label={t('Speed {speed}×', { speed })}
        onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
      >
        {speed}×
      </button>
    </>
  )
}
