import { useEffect, useRef, useState } from 'react'

export const clockText = (seconds) => {
  const left = Math.max(0, seconds)
  // Tenths in the last ten seconds, when they matter.
  if (left < 10) return left.toFixed(1)
  return `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`
}

// One player's clock. The server keeps the real time; this only counts down
// between its answers, and tells us when it looks like the flag has fallen.
export default function Clock({ seconds, running, onFlag }) {
  const [now, setNow] = useState(() => Date.now())
  const [start, setStart] = useState({ seconds, at: now })
  const flagged = useRef(false)

  useEffect(() => {
    flagged.current = false
    setStart({ seconds, at: Date.now() })
    setNow(Date.now())
  }, [seconds, running])

  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(timer)
  }, [running])

  const left = running ? Math.max(0, start.seconds - (now - start.at) / 1000) : seconds

  useEffect(() => {
    if (running && left <= 0 && !flagged.current) {
      flagged.current = true
      onFlag?.()
    }
  }, [running, left, onFlag])

  return (
    <span className={running && left < 20 ? 'clock low' : 'clock'} role="timer">
      {clockText(left)}
    </span>
  )
}
