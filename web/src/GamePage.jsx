import { kittenUrl } from './Avatar.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import Board from './Board.jsx'
import Clock from './Clock.jsx'
import Count from './Count.jsx'
import Finale from './Finale.jsx'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'
import SaveGame from './SaveGame.jsx'
import { canPlay, capitalise, columnLabel, inviteUrl, seatOf, statusText } from './board.js'
import { t } from './i18n.js'
import { liveFrames } from './replay.js'
import { gameToReplay } from './sgf.js'

// Who sits on a side. The server only knows colours, so names come from here:
// your account if you have one, and otherwise what kind of player it is.
function identity(colour, game, username, computer) {
  const seat = seatOf(game)
  const you = { name: username ?? t('Guest'), letter: username?.[0].toUpperCase() ?? '?', you: true }
  if (game.mode === 'local') {
    if (colour === 'black') return { ...you, name: username ?? t('Player 1'), letter: username?.[0].toUpperCase() ?? '1' }
    return { name: t('Player 2'), letter: '2' }
  }
  if (seat === colour) return you
  if (game.mode === 'ai') return { name: computer, ai: true }
  if (game.waiting) return { name: t('Waiting for a friend…'), letter: '…' }
  return { name: t(seat === null ? capitalise(colour) : 'Friend'), letter: seat === null ? '?' : 'F' }
}

// One player's strip, above or below the board: picture, name and time.
function PlayerBar({ colour, game, username, computer, avatar, captured, busy, onFlag, onProfile }) {
  const player = identity(colour, game, username, computer)
  // While the computer is replying the highlight is already on its side, so
  // nothing else has to change on screen.
  const replying = busy && game.mode === 'ai'
  const active = !game.over && !game.waiting && (game.to_play === colour) !== replying
  // Your own picture and name open your profile.
  const Who = player.you && onProfile ? 'button' : 'span'
  return (
    <div className={`player glass-${colour}${active ? ' active' : ''}`}>
      <Who className="strip-who" {...(Who === 'button' ? { onClick: onProfile, title: t('View profile') } : {})}>
        <span className={player.ai ? 'portrait ai' : player.you ? 'portrait you' : 'portrait'} aria-hidden="true">
          {player.ai ? <Logo /> : player.you && avatar ? <img className="kitten" src={kittenUrl(avatar)} alt="" /> : player.letter}
          <span className={`dot dot-${colour}`} />
        </span>
        <span className="identity-lines">
          <span className="player-name">{player.name}</span>
          <span className="sub">
            {t(capitalise(colour))}
            {captured > 0 && ` · ${t('Captured {n}', { n: captured })}`}
          </span>
        </span>
      </Who>
      {game.clock && (
        <Clock
          seconds={game.clock[colour]}
          periods={game.clock.periods}
          periodSeconds={game.clock.period_seconds}
          running={!game.over && game.clock.running === colour} onFlag={onFlag} />
      )}
    </div>
  )
}

// The moves so far, two to a row. Click one to look back at it.
function MoveList({ game, shown, onShow }) {
  const moves = game.moves ?? []
  const end = useRef(null)
  useEffect(() => {
    // Keep the newest move in sight without scrolling the whole page.
    const list = end.current
    if (list) list.scrollTop = list.scrollHeight
  }, [moves.length])

  const cell = (index) =>
    index < moves.length && (
      <button className="move" aria-current={shown === index + 1} onClick={() => onShow(index + 1)}>
        {moves[index] ? `${columnLabel(moves[index][1])}${game.size - moves[index][0]}` : t('Pass')}
      </button>
    )
  const step = (label, glyph, target) => (
    <button className="secondary" aria-label={t(label)} title={t(label)} disabled={target === shown} onClick={() => onShow(target)}>
      {glyph}
    </button>
  )

  return (
    <section className="history" aria-label={t('Moves')}>
      <div className="move-list" ref={end}>
        {moves.length === 0 && <p className="hint">{t('No moves yet.')}</p>}
        <ol>
          {moves.map((_, i) =>
            i % 2 === 0 ? (
              <li key={i}>
                <span>{i / 2 + 1}.</span>
                {cell(i)}
                {cell(i + 1)}
              </li>
            ) : null,
          )}
        </ol>
      </div>
      <div className="stepper">
        {step('First move', '⏮', 0)}
        {step('Previous move', '‹', Math.max(0, shown - 1))}
        {step('Next move', '›', Math.min(moves.length, shown + 1))}
        {step('Latest move', '⏭', moves.length)}
      </div>
    </section>
  )
}

function InviteBox({ game, onCancel }) {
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
      <button className="cancel-invite" onClick={onCancel}>{t('Cancel invite')}</button>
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
    game.clock && (game.clock.periods ? t('Byo-yomi {n} × {s}s', { n: game.clock.periods, s: game.clock.period_seconds }) : t('Timed game')),
  ]
  return <p className="rules-line">{parts.filter(Boolean).join(' · ')}</p>
}

// Shows a game: the board between the two players, and the controls beside it.
export default function GamePage({ game, busy, pending, error, onPlay, onPass, onNewGame, onJoin, onResign, onCancelInvite, onDraw, onReview, onFlag, onProfile, username, avatar, computer = 'weiqi_zero AI' }) {
  const [showScore, setShowScore] = useState(false)
  const [viewing, setViewing] = useState(null) // an earlier move, or null for the live board
  const counted = Boolean(game.detail) && !game.resigned && !game.drawn
  const finished = game.over && counted
  const seat = seatOf(game)
  const joinOffer = game.mode === 'online' && game.you === null && game.waiting
  const joinColour = game.human === 'black' ? 'white' : 'black'
  const playable = canPlay(game) && !busy && viewing === null
  const ghost = seat === 'both' ? game.to_play : seat === 'black' || seat === 'white' ? seat : null

  const moves = game.moves ?? []
  const frames = useMemo(() => liveFrames(game.size, game.moves ?? []), [game.size, game.moves])
  const shown = viewing === null ? moves.length : Math.min(viewing, moves.length)
  const past = viewing === null ? null : frames[shown]
  const captured = frames[shown].captures
  const show = (n) => setViewing(n >= moves.length ? null : n)

  // The ending plays when you see the game finish, not when you reopen an old one.
  const [finale, setFinale] = useState(false)
  const wasOver = useRef(game.over)
  useEffect(() => {
    if (game.over && !wasOver.current) {
      setViewing(null)
      setFinale(true)
    }
    if (!game.over) setFinale(false)
    wasOver.current = game.over
  }, [game.over])

  // Your own side sits at the bottom, as at a real board.
  const bottom = seat === 'white' ? 'white' : 'black'
  const top = bottom === 'black' ? 'white' : 'black'
  const bar = (colour) => <PlayerBar colour={colour} game={game} username={username} computer={computer} avatar={avatar} captured={captured[colour]} busy={busy} onFlag={onFlag} onProfile={onProfile} />
  const playing = !game.over && !joinOffer && seat !== null && !game.waiting
  // A draw is agreed between two people; the computer does not take one.
  const offered = game.draw_offer && game.draw_offer !== seat // your friend is asking
  const askDraw = () => {
    if (game.mode === 'local' && !window.confirm(t('Do both players agree to a draw?'))) return
    onDraw()
  }

  return (
    <div className="game-layout playing">
      <div className="board-wrap">
        {bar(top)}
        <Board
          game={past ? { size: game.size, board: past.board, last_move: past.last } : game}
          onPlay={onPlay}
          disabled={!playable}
          pending={past ? null : pending}
          ghost={past ? null : ghost}
          territory={!past && (finished || (showScore && counted)) ? game.territory : null}
          tallying={finale && finished && !past}
        />
        {finale && <Finale game={game} onClose={() => setFinale(false)} />}
        {bar(bottom)}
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
            <header className={game.over ? 'outcome ended' : 'outcome'}>
              {game.over && <span className={`dot dot-${game.winner}`} aria-hidden="true" />}
              <div>
                {/* While the ending plays, it names the winner and the points. */}
                <p
                  // Unless a friend is far away, the highlighted player already says whose turn it is.
                  className={game.mode !== 'online' && !game.over ? 'status sr-only' : 'status'}
                  aria-live="polite"
                >{finished && finale ? t('Game over') : statusText(game, busy)}</p>
                <RulesLine game={game} />
              </div>
            </header>
            {game.waiting && seat !== null && <InviteBox game={game} onCancel={onCancelInvite} />}
            {!finale && finished && <Count game={game} reveal />}
            {showScore && counted && !game.over ? (
              <div className="live-score">
                <Count game={game} />
                <p className="hint">{t('Shaded areas are an estimate of who holds what right now.')}</p>
              </div>
            ) : (
              <MoveList game={game} shown={shown} onShow={show} />
            )}
            {past && (
              <button className="back-live" onClick={() => setViewing(null)}>
                {t('Move {n} of {total}', { n: shown, total: moves.length })} · {t('Back to the game')}
              </button>
            )}
          </>
        )}

        {error && <p role="alert" className="error">{error}</p>}

        {/* The one or two things you are most likely to do next. */}
        <div className="actions">
          {playing && (
            <>
              <button className="secondary" onClick={onPass} disabled={!canPlay(game) || viewing !== null} title={t('Two passes in a row end the game.')}>{t('Pass')}</button>
              {game.mode !== 'ai' && !offered && (
                <button className="secondary" disabled={game.draw_offer === seat} onClick={askDraw}>
                  <Icon name="draw" />
                  {t(game.draw_offer === seat ? 'Draw offered' : 'Draw')}
                </button>
              )}
              <button
                className="secondary danger"
                onClick={() => window.confirm(t('Resign this game?')) && onResign()}
              >
                <Icon name="resign" />
                {t('Resign')}
              </button>
            </>
          )}
          {game.over && <button onClick={onNewGame}>{t('New game')}</button>}
          {game.over && onReview && seat !== null && <button className="secondary" onClick={onReview}>{t('Replay game')}</button>}
        </div>
        {/* Everything else, kept quiet. */}
        <div className="tools">
          {counted && !game.over && !game.waiting && !joinOffer && (
            <button aria-pressed={showScore} onClick={() => setShowScore(!showScore)}>
              {t(showScore ? 'Hide score' : 'Show score')}
            </button>
          )}
          {game.over && !finale && (
            <button onClick={() => setFinale(true)}>{t('Show the count again')}</button>
          )}
          {game.over && !joinOffer && moves.length > 0 && (
            <SaveGame replay={gameToReplay(game)} linkId={game.id} />
          )}
        </div>
        {/* Anything that comes and goes sits below the buttons. */}
        {playing && offered && (
          <div className="draw-offer" role="status">
            <p>{t('Your friend offers a draw.')}</p>
            <button onClick={() => onDraw()} disabled={busy}>{t('Accept')}</button>
            <button className="secondary" onClick={() => onDraw(false)} disabled={busy}>{t('Decline')}</button>
          </div>
        )}

      </aside>
    </div>
  )
}
