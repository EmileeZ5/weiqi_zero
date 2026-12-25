import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Avatar, { KITTENS, kittenUrl } from './Avatar.jsx'
import PuzzleProgress from './PuzzleProgress.jsx'
import ReplayViewer from './ReplayViewer.jsx'
import { changeAvatar, changeBio, getGameReplay, getMyGames, getMyReplay, getProfile } from './api.js'
import { capitalise } from './board.js'
import { locale, t } from './i18n.js'
import { solvedIds, streak } from './progress.js'

const day = (iso) => new Date(iso).toLocaleDateString(locale(), { dateStyle: 'medium' })

// The player's seal: their initial cut in red, as on a signed scroll.
function Seal({ name }) {
  return <span className="seal" aria-hidden="true">{name}</span>
}

// The pictures to choose from, over the page so that nothing under it moves.
function PicturePicker({ name, current, onChoose, onClose }) {
  const close = useRef(null)
  useEffect(() => {
    const opener = document.activeElement
    close.current.focus()
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [onClose])

  return createPortal(
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card dialog" role="dialog" aria-modal="true" aria-label={t('Choose a picture')}>
        <header>
          <h2>{t('Choose a picture')}</h2>
          <button ref={close} className="secondary" onClick={onClose}>{t('Done')}</button>
        </header>
        <div className="kitten-picker">
          <button className="initial" aria-label={t('Use my initial')} title={t('Use my initial')} aria-pressed={!current} onClick={() => onChoose(0)}>
            {name[0].toUpperCase()}
          </button>
          {Array.from({ length: KITTENS }, (_, i) => i + 1).map((n) => (
            <button key={n} aria-label={t('Kitten {n}', { n })} aria-pressed={current === n} onClick={() => onChoose(n)}>
              <img src={kittenUrl(n)} alt="" />
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}

// Numbers read as one line of writing, not a row of boxes.
function Figures({ items }) {
  return (
    <dl className="figures">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{t(label)}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

// What a visitor without an account sees: what they have, and what signing up adds.
function GuestProfile({ onSignUp, onLogIn }) {
  const facts = { played: 0, wins: 0, solved: solvedIds().length, streak: streak() }
  return (
    <div className="profile">
      <article className="card ledger person">
        <header className="ledger-side">
          <Seal name="客" />
          <div className="who">
            <h2>{t('Guest')}</h2>
            <p className="hint">{t('You are playing without an account.')}</p>
          </div>
          <div className="row">
            <button onClick={onSignUp}>{t('Create an account')}</button>
            <button className="link" onClick={onLogIn}>{t('I already have an account')}</button>
          </div>
        </header>
        <div className="ledger-main">
        <Figures items={[['Puzzles solved', facts.solved], ['Day streak', facts.streak]]} />
        <section className="ledger-section signup">
          <h3>{t('Keep your games')}</h3>
          <ul>
            <li>{t('A profile with your record on every board size')}</li>
            <li>{t('Every game against the computer saved to replay')}</li>
            <li>{t('Ranked play when it arrives')}</li>
          </ul>
        </section>
        <div className="ledger-columns">
          <PuzzleProgress />
        </div>
        </div>
      </article>
    </div>
  )
}

// A player's page: who they are, how they play, and their games.
export default function ProfilePage({ name, me, onAccount, onLogOut, onSignUp, onLogIn, onAvatar }) {
  const [picking, setPicking] = useState(false)
  const [draft, setDraft] = useState(null) // the bio while you edit it
  const [profile, setProfile] = useState(null)
  const [games, setGames] = useState([])
  const [tab, setTab] = useState('overview')
  const [replay, setReplay] = useState(null)
  const [error, setError] = useState(null)
  const mine = name === me
  const closePicker = useCallback(() => setPicking(false), [])

  useEffect(() => {
    setProfile(null)
    setError(null)
    setTab('overview')
    setPicking(false)
    if (!name) return
    getProfile(name).then(setProfile).catch((e) => setError(e.message))
    if (name === me) getMyGames().then(setGames).catch((e) => setError(e.message))
  }, [name, me])

  if (!name) return <GuestProfile onSignUp={onSignUp} onLogIn={onLogIn} />
  if (replay) return <ReplayViewer replay={replay} closeLabel="← Profile" onClose={() => setReplay(null)} />
  if (!profile) {
    return error ? <p role="alert" className="error">{error}</p> : <p className="hint">{t('Loading…')}</p>
  }

  // A shared replay names nobody; here we know whose game it is.
  const named = (found, game) => ({
    ...found,
    black: game.colour === 'black' ? profile.username : t('Computer'),
    white: game.colour === 'white' ? profile.username : t('Computer'),
  })

  const show = (avatar) => {
    setProfile((now) => ({ ...now, avatar }))
    onAvatar(avatar)
  }
  const choose = (avatar) => {
    const before = profile.avatar
    setPicking(false)
    setError(null)
    show(avatar)
    changeAvatar(avatar).catch((e) => {
      show(before)
      setError(e.message)
    })
  }

  const seal = profile.avatar
    ? <Avatar name={profile.username} cat={profile.avatar} className="seal" />
    : <Seal name={profile.username[0].toUpperCase()} />

  const facts = { ...profile, solved: mine ? solvedIds().length : 0, streak: mine ? streak() : 0 }
  const tabs = [['overview', 'Overview'], ['games', 'Games']]
  const rate = profile.played ? Math.round((100 * profile.wins) / profile.played) : 0
  return (
    <div className="profile">
      <article className="card ledger person">
        <header className="ledger-side">
          {mine ? (
            <button
              className="picture-button"
              aria-label={t('Change picture')}
              aria-haspopup="dialog"
              title={t('Change picture')}
              onClick={() => setPicking(true)}
            >
              {seal}
              <span aria-hidden="true">{t('Change')}</span>
            </button>
          ) : (
            seal
          )}
          <div className="who">
            <h2>{profile.username}</h2>
            <p className="hint">{t('Joined {date}', { date: day(profile.joined) })}</p>
            {draft === null ? (
              <div className="bio">
                {profile.bio && <p>{profile.bio}</p>}
                {mine && (
                  <button className="link" onClick={() => setDraft(profile.bio ?? '')}>
                    {t(profile.bio ? 'Edit bio' : 'Add a bio')}
                  </button>
                )}
              </div>
            ) : (
              <form
                className="bio find"
                onSubmit={(event) => {
                  event.preventDefault()
                  changeBio(draft)
                    .then(() => {
                      setProfile({ ...profile, bio: draft.trim() })
                      setDraft(null)
                    })
                    .catch((e) => setError(e.message))
                }}
              >
                <input aria-label={t('Bio')} value={draft} maxLength={160} autoFocus onChange={(e) => setDraft(e.target.value)} />
                <button type="submit">{t('Save')}</button>
                <button type="button" className="secondary" onClick={() => setDraft(null)}>{t('Cancel')}</button>
              </form>
            )}
          </div>
          {mine && (
            <div className="row">
              <button className="link" onClick={onAccount}>{t('Account and security')}</button>
              <button className="link" onClick={onLogOut}>{t('Log out')}</button>
            </div>
          )}
        </header>

        {mine && picking && (
          <PicturePicker name={profile.username} current={profile.avatar} onChoose={choose} onClose={closePicker} />
        )}

        <div className="ledger-main">
        <Figures
          items={[
            ['Games finished', profile.played],
            ['Wins', profile.wins],
            ['Losses', profile.played - profile.wins],
            ['Win rate', profile.played ? `${rate}%` : '–'],
            ...(mine ? [['Puzzles solved', facts.solved], ['Day streak', facts.streak]] : []),
          ]}
        />

        <div className="ledger-panel">
        <div className="ledger-tabs" role="tablist">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {t(label)}
            </button>
          ))}
        </div>

        <div className="ledger-body" role="tabpanel" tabIndex={0} key={tab}>
        {error && <p role="alert" className="error">{error}</p>}

        {tab === 'overview' && (
          <div className="ledger-columns">
            <div className="ledger-stack">
              <section>
                <h3>{t('By board size')}</h3>
                <table className="record">
                  <tbody>
                    {profile.sizes.map((s) => (
                      <tr key={s.size}>
                        <th scope="row">{s.size} × {s.size}</th>
                        <td>{t('{wins} won of {played}', s)}</td>
                        <td>{s.played ? `${Math.round((100 * s.wins) / s.played)}%` : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
            {mine && <PuzzleProgress />}
          </div>
        )}

        {tab === 'games' && !mine && (
          <section className="ledger-section">
            {!profile.recent?.length && <p className="hint">{t('No games yet.')}</p>}
            <ul className="game-list">
              {profile.recent?.map((game) => (
                <li key={game.id}>
                  <span className={game.won ? 'result won' : 'result lost'}>{t(game.won ? 'Won' : 'Lost')}</span>
                  <span>{t('{size} × {size} as {colour} · {date}', { size: game.size, colour: t(capitalise(game.colour)), date: day(game.date) })}</span>
                  <button className="link" onClick={() => getGameReplay(game.id).then((found) => setReplay(named(found, game))).catch((e) => setError(e.message))}>
                    {t('Replay')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === 'games' && mine && (
          <section className="ledger-section">
            {games.length === 0 && <p className="hint">{t('No games yet.')}</p>}
            <ul className="plain">
              {games.slice(0, 20).map((game) => (
                <li key={game.id} className={`match ${!game.over ? '' : game.winner === game.human ? 'won' : 'lost'}`}>
                  <span>{t('{size} × {size} as {colour} · {date}', { size: game.size, colour: t(capitalise(game.human)), date: day(game.created_at) })}</span>
                  <span className="tag">{t(!game.over ? 'Unfinished' : game.winner === game.human ? 'Won' : 'Lost')}</span>
                  <button className="link" onClick={() => getMyReplay(game.id).then(setReplay).catch((e) => setError(e.message))}>
                    {t('Review')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        </div>
        </div>
        </div>
      </article>
    </div>
  )
}
