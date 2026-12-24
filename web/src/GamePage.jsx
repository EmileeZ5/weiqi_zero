import { useState } from 'react'
import Board from './Board.jsx'
import Clock from './Clock.jsx'
import Count from './Count.jsx'
import { canPlay, capitalise, inviteUrl, seatOf, statusText } from './board.js'
import { t } from './i18n.js'

function PlayerRow({ colour, game, onFlag }) {
  const seat = seatOf(game)
  const active = !game.over && !game.waiting && game.to_play === colour
  const tag =
    seat === colour ? 'You' : seat === 'both' ? null : game.mode === 'ai' ? 'AI' : null
  return (
    <li className={active ? 'player active' : 'player'}>
      <span className={`dot dot-${colour}`} aria-hidden="true" />
      <span className="player-name">{t(capitalise(colour))}</span>
      {tag && <span className="tag">{t(tag)}</span>}
      {active && <span className="turn">{t('to play')}</span>}
      {game.score && <span className="area">{game.score[colour]}</span>}
      {game.clock && (
        <Clock seconds={game.clock[colour]} running={!game.over && game.clock.running === colour} onFlag={onFlag} />
      )}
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
      <p>{t('Send this link to your friend:')}</p>
      <div className="invite-row">
        <input id="invite-link" readOnly value={url} aria-label={t('Invite link')} onFocus={(e) => e.target.select()} />
        <button onClick={copy}>{t(copied ? 'Copied!' : 'Copy link')}</button>
      </div>
      <p className="hint">{t('This page updates by itself when they join.')}</p>
    </div>
  )
}

// The rules agreed when the game was made, so both players know them.
function RulesLine({ game }) {
  if (!game.scoring) return null
  const parts = [
    t(game.scoring === 'japanese' ? 'Japanese counting' : 'Chinese counting'),
    `${t('Komi')} ${game.komi}`,
    game.score_check === false && t('Score hidden until the end'),
    game.clock && t('Clock +{n}s a move', { n: game.clock.increment }),
  ]
  return <p className="rules-line">{parts.filter(Boolean).join(' · ')}</p>
}

// Shows a game: the board, whose turn it is, and what you can do.
export default function GamePage({ game, busy, pending, error, onPlay, onPass, onLeave, onJoin, onResign, onReview, onFlag }) {
  const [showScore, setShowScore] = useState(false)
  const counted = Boolean(game.detail) && !game.resigned
  const finished = game.over && counted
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
          territory={finished || (showScore && counted) ? game.territory : null}
        />
      </div>

      <aside className="card side">
        {joinOffer ? (
          <div className="join">
            <h3>{t('You have been invited')}</h3>
            <p>{t('A friend started a {size} × {size} game. You would play {colour}.', { size: game.size, colour: t(capitalise(joinColour)) })}</p>
            <RulesLine game={game} />
            <button onClick={onJoin} disabled={busy}>
              {busy ? t('Joining…') : t('Join as {colour}', { colour: t(capitalise(joinColour)) })}
            </button>
          </div>
        ) : (
          <>
            <p className="status" aria-live="polite">{statusText(game, busy)}</p>
            <ul className="players">
              <PlayerRow colour="black" game={game} onFlag={onFlag} />
              <PlayerRow colour="white" game={game} onFlag={onFlag} />
            </ul>
            <RulesLine game={game} />
            {game.waiting && seat !== null && <InviteBox game={game} />}
            {(finished || (showScore && counted)) && <Count game={game} reveal={finished} />}
            {showScore && !game.over && (
              <p className="hint">{t('Shaded areas are an estimate of who holds what right now.')}</p>
            )}
          </>
        )}

        {error && <p role="alert" className="error">{error}</p>}

        <div className="actions">
          {!game.over && !joinOffer && seat !== null && !game.waiting && (
            <button onClick={onPass} disabled={!playable}>{t('Pass')}</button>
          )}
          {counted && !game.over && !game.waiting && !joinOffer && (
            <button className="secondary" aria-pressed={showScore} onClick={() => setShowScore(!showScore)}>
              {t(showScore ? 'Hide score' : 'Show score')}
            </button>
          )}
          {!game.over && !joinOffer && seat !== null && !game.waiting && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => window.confirm(t('Resign this game?')) && onResign()}
            >
              {t('Resign')}
            </button>
          )}
          {game.over && onReview && seat !== null && <button onClick={onReview}>{t('Review game')}</button>}
          <button className="secondary" onClick={onLeave}>
            {t(game.over ? 'New game' : 'Leave game')}
          </button>
        </div>
        {!game.over && !game.waiting && seat !== null && (
          <p className="hint">
            {t('Two passes in a row end the game.')} {t('Capture dead stones first: every stone left counts as alive.')}{' '}
            {t('Leaving keeps the game; you can resume it.')}
          </p>
        )}
      </aside>
    </div>
  )
}
