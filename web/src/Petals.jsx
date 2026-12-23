import { useEffect, useState } from 'react'

const COUNT = 46
const LONGEST = 7000 // milliseconds; after this every petal has landed

const between = (low, high) => low + Math.random() * (high - low)

function makePetals() {
  return Array.from({ length: COUNT }, (_, i) => ({
    id: i,
    blossom: i % 6 === 0, // a few whole flowers among the single petals
    style: {
      left: `${between(-5, 100)}%`,
      '--size': `${between(12, 24)}px`,
      '--drift': `${between(-6, 22)}vw`,
      '--spin': `${between(-720, 720)}deg`,
      '--flip': `${between(360, 1080)}deg`,
      animationDuration: `${between(3.2, 5.6)}s`,
      animationDelay: `${between(0, 1.3)}s`,
    },
  }))
}

// A gust of plum blossom when a game begins.
export default function Petals() {
  const [petals, setPetals] = useState(makePetals)

  useEffect(() => {
    const timer = setTimeout(() => setPetals([]), LONGEST)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="petals" aria-hidden="true">
      {petals.map(({ id, blossom, style }) => (
        <span key={id} className={blossom ? 'petal blossom' : 'petal'} style={style} />
      ))}
    </div>
  )
}
