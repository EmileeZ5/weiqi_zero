import { useEffect, useRef, useState } from 'react'

export const clockText = (seconds) => {
  const left = Math.max(0, seconds)
  // Tenths in the last ten seconds, when they matter.
  if (left < 10) return left.toFixed(1)
  return `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`
}

// Seconds left in all; once the main time is gone, show the byo-yomi period
// being used and how many remain.
const reading = (left, periods, periodSeconds) => {
  if (!periods || left > periods * periodSeconds) {
    const main = left - (periods || 0) * (periodSeconds || 0)
    return { text: clockText(main), low: !periods && left < 20 }
  }
  const remaining = Math.max(1, Math.ceil(left / periodSeconds))
  const current = left - (remaining - 1) * periodSeconds
  return { text: `${clockText(current)} ×${remaining}`, low: current < 10 }
}

// One player's clock. The server keeps the real time; this only counts down
// between its answers, and tells us when it looks like the flag has fallen.
export default function Clock({ seconds, periods = 0, periodSeconds = 0, running, onFlag }) {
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

  const { text, low } = reading(left, periods, periodSeconds)

  return (
    <span className={running && low ? 'clock low' : 'clock'} role="timer">
      {text}
    </span>
  )
}
