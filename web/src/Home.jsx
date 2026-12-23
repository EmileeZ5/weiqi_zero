import { useState } from 'react'
import bowls from './art/bowls.svg'
import letter from './art/letter.svg'
import network from './art/network.svg'
import { tilt } from './tilt.js'

const SIZES = [
  [9, '9 × 9 (quick)'],
  [13, '13 × 13'],
  [19, '19 × 19 (full)'],
]

function SizeSelect({ id, value, onChange }) {
  return (
    <label htmlFor={id}>
      Board size
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {SIZES.map(([n, label]) => (
          <option key={n} value={n}>{label}</option>
        ))}
      </select>
    </label>
  )
}

function ColourSelect({ id, value, onChange, label = 'You play' }) {
  return (
    <label htmlFor={id}>
      {label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="black">Black (moves first)</option>
        <option value="white">White</option>
      </select>
    </label>
  )
}

// The start screen: three ways to play. `onStart(mode, size, color)` creates the game.
export default function Home({ onStart, busy, error, signedIn }) {
  const [localSize, setLocalSize] = useState(9)
  const [onlineSize, setOnlineSize] = useState(9)
  const [onlineColor, setOnlineColor] = useState('black')
  const [aiSize, setAiSize] = useState(9)
  const [aiColor, setAiColor] = useState('black')

  return (
    <>
      <section className="hero">
        <span className="seal" lang="zh" aria-hidden="true">圍棋</span>
        <h2>Play Go with anyone.</h2>
        <p>
          Share a screen with a friend, send them a link to play online, or
          practice against the computer. No account needed.
        </p>
      </section>

      <div className="modes">
        <section {...tilt} className="card mode" aria-labelledby="mode-local">
          <img className="mode-art" src={bowls} alt="" />
          <h3 id="mode-local">Two players, one computer</h3>
          <p>Pass and play. Take turns on the same screen, like a real board.</p>
          <div className="fields">
            <SizeSelect id="local-size" value={localSize} onChange={setLocalSize} />
          </div>
          <button onClick={() => onStart('local', localSize, 'black')} disabled={busy}>
            Start local game
          </button>
        </section>

        <section {...tilt} className="card mode" aria-labelledby="mode-online">
          <img className="mode-art" src={letter} alt="" />
          <h3 id="mode-online">Play a friend online</h3>
          <p>Get a link, send it to a friend, and play from different places.</p>
          <div className="fields">
            <SizeSelect id="online-size" value={onlineSize} onChange={setOnlineSize} />
            <ColourSelect id="online-color" value={onlineColor} onChange={setOnlineColor} />
          </div>
          <button onClick={() => onStart('online', onlineSize, onlineColor)} disabled={busy}>
            Create invite link
          </button>
        </section>

        <section {...tilt} className="card mode" aria-labelledby="mode-ai">
          <img className="mode-art" src={network} alt="" />
          <h3 id="mode-ai">Play the computer</h3>
          <p>
            Practice against the AI.{' '}
            {signedIn ? 'Your games are rated.' : 'Log in to get a rating.'}
          </p>
          <div className="fields">
            <SizeSelect id="ai-size" value={aiSize} onChange={setAiSize} />
            <ColourSelect id="ai-color" value={aiColor} onChange={setAiColor} />
          </div>
          <button onClick={() => onStart('ai', aiSize, aiColor)} disabled={busy}>
            {busy ? 'Starting…' : 'Start game'}
          </button>
        </section>
      </div>

      {error && <p role="alert" className="error">{error}</p>}
    </>
  )
}
