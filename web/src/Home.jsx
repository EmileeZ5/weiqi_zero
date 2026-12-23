import { useState } from 'react'

const SIZES = [
  [9, '9 × 9'],
  [13, '13 × 13'],
  [19, '19 × 19'],
]
const COLOURS = [
  ['black', 'Black'],
  ['white', 'White'],
]

// A row of choices where one is picked, like the switches on a phone.
function Segmented({ name, legend, options, value, onChange }) {
  return (
    <fieldset className="segmented">
      <legend>{legend}</legend>
      <div>
        {options.map(([option, label]) => (
          <label key={option}>
            <input
              type="radio"
              name={name}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// Simple line drawings, all in one style.
const ICONS = {
  local: (
    <>
      <circle cx="9" cy="12" r="6" fill="currentColor" stroke="none" />
      <circle cx="16" cy="12" r="5.25" />
    </>
  ),
  online: (
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  ),
  ai: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="3" />
      <path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3" />
    </>
  ),
}

function Mode({ id, icon, title, text, action, busy, onStart, children }) {
  return (
    <section className="card mode" aria-labelledby={id}>
      <svg className="mode-icon" viewBox="0 0 24 24" aria-hidden="true">
        {ICONS[icon]}
      </svg>
      <h3 id={id}>{title}</h3>
      <p>{text}</p>
      <div className="fields">{children}</div>
      <button onClick={onStart} disabled={busy}>{action}</button>
    </section>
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
        <p className="eyebrow">
          <span lang="zh">圍棋</span> · Weiqi
        </p>
        <h2>Play Go with anyone.</h2>
        <p>Share a screen, send a friend a link, or challenge the computer. No account needed.</p>
      </section>

      <div className="modes">
        <Mode
          id="mode-local"
          icon="local"
          title="Two players, one computer"
          text="Take turns on the same screen, like a real board."
          action="Start local game"
          busy={busy}
          onStart={() => onStart('local', localSize, 'black')}
        >
          <Segmented name="local-size" legend="Board size" options={SIZES} value={localSize} onChange={setLocalSize} />
        </Mode>

        <Mode
          id="mode-online"
          icon="online"
          title="Play a friend online"
          text="Send a link and play from anywhere."
          action="Create invite link"
          busy={busy}
          onStart={() => onStart('online', onlineSize, onlineColor)}
        >
          <Segmented name="online-size" legend="Board size" options={SIZES} value={onlineSize} onChange={setOnlineSize} />
          <Segmented name="online-color" legend="You play" options={COLOURS} value={onlineColor} onChange={setOnlineColor} />
        </Mode>

        <Mode
          id="mode-ai"
          icon="ai"
          title="Play the computer"
          text={signedIn ? 'Your games are rated.' : 'Log in to get a rating.'}
          action={busy ? 'Starting…' : 'Start game'}
          busy={busy}
          onStart={() => onStart('ai', aiSize, aiColor)}
        >
          <Segmented name="ai-size" legend="Board size" options={SIZES} value={aiSize} onChange={setAiSize} />
          <Segmented name="ai-color" legend="You play" options={COLOURS} value={aiColor} onChange={setAiColor} />
        </Mode>
      </div>

      {error && <p role="alert" className="error">{error}</p>}
    </>
  )
}
