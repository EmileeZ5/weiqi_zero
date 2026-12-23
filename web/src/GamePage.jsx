import { useState } from 'react'
import Board from './Board.jsx'
import { canPlay, capitalise, inviteUrl, seatOf, statusText } from './board.js'
import { isMuted, setMuted } from './sound.js'

function PlayerRow({ colour, game }) {
  const seat = seatOf(game)
  const active = !game.over && !game.waiting && game.to_play === colour
  const tag =
    seat === colour ? 'You' : seat === 'both' ? null : game.mode === 'ai' ? 'AI' : null
  return (
    <li className={active ? 'player active' : 'player'}>
      <span className={`dot dot-${colour}`} aria-hidden="true" />
      <span className="player-name">{capitalise(colour)}</span>
      {tag && <span className="tag">{tag}</span>}
      {active && <span className="turn">to play</span>}
      <span className="area">{game.score[colour]}</span>
    </li>
  )
}

function InviteBox({ game }) {
  const [copied, setCopied] = useState(false)
  const url = inviteUrl(game.id)

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      document.getElementById('invite-link')?.select()
    }
  }

  return (
    <div className="invite">
      <p>Send this link to your friend:</p>
      <div className="invite-row">
        <input id="invite-link" readOnly value={url} aria-label="Invite link" onFocus={(e) => e.target.select()} />
        <button onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button>
      </div>
      <p className="hint">This page updates by itself when they join.</p>
    </div>
  )
}

function SoundToggle() {
  const [muted, setState] = useState(isMuted)
  const toggle = () => {
    setMuted(!muted)
    setState(!muted)
  }
  return (
    <button
      className="icon-button"
      onClick={toggle}
      aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
      title={muted ? 'Turn sound on' : 'Turn sound off'}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z" />
        {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
      </svg>
    </button>
  )
}

// Shows a game: the board, whose turn it is, and what you can do.
export default function GamePage({ game, busy, pending, error, onPlay, onPass, onLeave, onJoin }) {
  const seat = seatOf(game)
  const joinOffer = game.mode === 'online' && game.you === null && game.waiting
  const joinColour = game.human === 'black' ? 'white' : 'black'
  const playable = canPlay(game) && !busy
  const ghost = seat === 'both' ? game.to_play : seat === 'black' || seat === 'white' ? seat : null

  return (
    <div className="game-layout">
      <div className="board-wrap">
        <Board
          game={game}
          onPlay={onPlay}
          disabled={!playable}
          pending={pending}
          ghost={ghost}
        />
      </div>

      <aside className="card side">
        {joinOffer ? (
          <div className="join">
            <h3>You have been invited</h3>
            <p>
              A friend started a {game.size} × {game.size} game. You would play{' '}
              <strong>{joinColour}</strong>.
            </p>
            <button onClick={onJoin} disabled={busy}>
              {busy ? 'Joining…' : `Join as ${capitalise(joinColour)}`}
            </button>
          </div>
        ) : (
          <>
            <p className="status" aria-live="polite">{statusText(game, busy)}</p>
            <ul className="players">
              <PlayerRow colour="black" game={game} />
              <PlayerRow colour="white" game={game} />
            </ul>
            {game.over && game.rated && game.rating_change != null && (
              <p className="status">
                Rating change: {game.rating_change > 0 ? '+' : ''}
                {game.rating_change}
              </p>
            )}
            {game.over && game.mode === 'ai' && !game.rated && (
              <p className="hint">Log in to get a rating for your games.</p>
            )}
            {game.waiting && seat !== null && <InviteBox game={game} />}
          </>
        )}

        {error && <p role="alert" className="error">{error}</p>}

        <div className="actions">
          {!game.over && !joinOffer && seat !== null && !game.waiting && (
            <button onClick={onPass} disabled={!playable}>Pass</button>
          )}
          <button className="secondary" onClick={onLeave}>
            {game.over ? 'New game' : 'Leave game'}
          </button>
          <SoundToggle />
        </div>
        {!game.over && !game.waiting && seat !== null && (
          <p className="hint">Two passes in a row end the game.</p>
        )}
      </aside>
    </div>
  )
}
