import { useEffect, useState } from 'react'
import Avatar, { KITTENS, kittenUrl } from './Avatar.jsx'
import PuzzleProgress from './PuzzleProgress.jsx'
import ReplayViewer from './ReplayViewer.jsx'
import { changeAvatar, changeBio, getGameReplay, getMyGames, getMyReplay, getProfile } from './api.js'
import { capitalise } from './board.js'
import { locale, t } from './i18n.js'
import { solvedIds, streak } from './progress.js'

const day = (iso) => new Date(iso).toLocaleDateString(locale(), { dateStyle: 'medium' })

// Earned from what you have really done; nothing is handed out for free.
const AWARDS = [
  ['First game', 'Finish a game', (p) => p.played >= 1],
  ['First win', 'Win a game', (p) => p.wins >= 1],
  ['Ten games', 'Finish ten games', (p) => p.played >= 10],
  ['Puzzle solver', 'Solve ten puzzles', (p) => p.solved >= 10, true],
  ['On a streak', 'Solve a puzzle three days in a row', (p) => p.streak >= 3, true],
]

function Awards({ facts, own }) {
  return (
    <ul className="badges">
      {AWARDS.filter(([, , , private_]) => own || !private_).map(([title, how, earned]) => (
        <li key={title} className={facts && earned(facts) ? 'badge earned' : 'badge'}>
          <span className="medal" aria-hidden="true" />
          <strong>{t(title)}</strong>
          <small>{t(how)}</small>
          <small className="state">{t(facts && earned(facts) ? 'Earned' : 'Not yet')}</small>
        </li>
      ))}
    </ul>
  )
}

// The player's seal: their initial cut in red, as on a signed scroll.
function Seal({ name }) {
  return <span className="seal" aria-hidden="true">{name}</span>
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
      <article className="card ledger">
        <header className="ledger-head">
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
          <section>
            <h3>{t('Awards')}</h3>
            <Awards facts={facts} own />
          </section>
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
  if (replay) return <ReplayViewer replay={replay} onClose={() => setReplay(null)} />
  if (!profile) {
    return error ? <p role="alert" className="error">{error}</p> : <p className="hint">{t('Loading…')}</p>
  }

  // A shared replay names nobody; here we know whose game it is.
  const named = (found, game) => ({
    ...found,
    black: game.colour === 'black' ? profile.username : t('Computer'),
    white: game.colour === 'white' ? profile.username : t('Computer'),
  })

  const choose = (avatar) =>
    changeAvatar(avatar)
      .then(() => {
        setProfile({ ...profile, avatar })
        setPicking(false)
        onAvatar(avatar)
      })
      .catch((e) => setError(e.message))

  const seal = profile.avatar
    ? <Avatar name={profile.username} cat={profile.avatar} className="seal" />
    : <Seal name={profile.username[0].toUpperCase()} />

  const facts = { ...profile, solved: mine ? solvedIds().length : 0, streak: mine ? streak() : 0 }
  const tabs = [['overview', 'Overview'], ...(mine ? [['games', 'Games']] : []), ['awards', 'Awards']]
  const rate = profile.played ? Math.round((100 * profile.wins) / profile.played) : 0
  return (
    <div className="profile">
      <article className="card ledger">
        <header className="ledger-head">
          {mine ? (
            <button
              className="picture-button"
              aria-label={t('Change picture')}
              aria-expanded={picking}
              title={t('Change picture')}
              onClick={() => setPicking(!picking)}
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
          <div className="kitten-picker" role="group" aria-label={t('Choose a picture')}>
            {Array.from({ length: KITTENS }, (_, i) => i + 1).map((n) => (
              <button key={n} aria-label={t('Kitten {n}', { n })} aria-pressed={profile.avatar === n} onClick={() => choose(n)}>
                <img src={kittenUrl(n)} alt="" />
              </button>
            ))}
            <button className="link" onClick={() => choose(0)}>{t('Use my initial')}</button>
          </div>
        )}

        <Figures
          items={[
            ['Games finished', profile.played],
            ['Wins', profile.wins],
            ['Losses', profile.played - profile.wins],
            ['Win rate', profile.played ? `${rate}%` : '–'],
            ...(mine ? [['Puzzles solved', facts.solved], ['Day streak', facts.streak]] : []),
          ]}
        />

        <div className="ledger-tabs" role="tablist">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {t(label)}
            </button>
          ))}
        </div>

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

        {tab === 'overview' && (
          <section className="ledger-section recent-games">
            <h3>{t('Recent games')}</h3>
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

        {tab === 'games' && (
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

        {tab === 'awards' && (
          <section className="ledger-section">
            <Awards facts={facts} own={mine} />
          </section>
        )}
      </article>
    </div>
  )
}
