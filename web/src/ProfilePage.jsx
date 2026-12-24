import { useEffect, useState } from 'react'
import PuzzleProgress from './PuzzleProgress.jsx'
import ReplayViewer from './ReplayViewer.jsx'
import { changeBio, getMyGames, getMyReplay, getProfile } from './api.js'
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

// What a visitor without an account sees: what they have, and what signing up adds.
function GuestProfile({ onSignUp, onLogIn }) {
  const facts = { played: 0, wins: 0, solved: solvedIds().length, streak: streak() }
  return (
    <div className="profile">
      <section className="card hero-card">
        <div className="banner" aria-hidden="true" />
        <div className="identity">
          <span className="avatar big guest" aria-hidden="true">?</span>
          <div>
            <h2>{t('Guest')}</h2>
            <p className="hint">{t('You are playing without an account.')}</p>
          </div>
        </div>
        <div className="signup">
          <div>
            <h3>{t('Keep your games')}</h3>
            <ul>
              <li>{t('A profile with your record on every board size')}</li>
              <li>{t('Every game against the computer saved to replay')}</li>
              <li>{t('Ranked play when it arrives')}</li>
            </ul>
          </div>
          <div className="signup-actions">
            <button onClick={onSignUp}>{t('Create an account')}</button>
            <button className="secondary" onClick={onLogIn}>{t('I already have an account')}</button>
          </div>
        </div>
        <dl className="headline">
          <div><dt>{t('Puzzles solved')}</dt><dd>{facts.solved}</dd></div>
          <div><dt>{t('Day streak')}</dt><dd>{facts.streak}</dd></div>
          <div><dt>{t('Games finished')}</dt><dd>–</dd></div>
          <div><dt>{t('Win rate')}</dt><dd>–</dd></div>
        </dl>
      </section>
      <PuzzleProgress />
      <section className="card">
        <h3>{t('Awards')}</h3>
        <Awards facts={facts} own />
      </section>
    </div>
  )
}

// A player's page: who they are, how they play, and their games.
export default function ProfilePage({ name, me, onAccount, onLogOut, onSignUp, onLogIn }) {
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
    if (!name) return
    getProfile(name).then(setProfile).catch((e) => setError(e.message))
    if (name === me) getMyGames().then(setGames).catch((e) => setError(e.message))
  }, [name, me])

  if (!name) return <GuestProfile onSignUp={onSignUp} onLogIn={onLogIn} />
  if (replay) return <ReplayViewer replay={replay} onClose={() => setReplay(null)} />
  if (!profile) {
    return error ? <p role="alert" className="error">{error}</p> : <p className="hint">{t('Loading…')}</p>
  }

  const facts = { ...profile, solved: mine ? solvedIds().length : 0, streak: mine ? streak() : 0 }
  const tabs = [['overview', 'Overview'], ...(mine ? [['games', 'Games']] : []), ['awards', 'Awards']]
  const rate = profile.played ? Math.round((100 * profile.wins) / profile.played) : 0
  return (
    <div className="profile">
      <section className="card hero-card">
        <div className="banner" aria-hidden="true" />
        <div className="identity">
          <span className="avatar big" aria-hidden="true">{profile.username[0].toUpperCase()}</span>
          <div>
            <h2>{profile.username}</h2>
            <p className="hint">{t('Joined {date}', { date: day(`${profile.joined}T12:00:00`) })} · {t('Unranked: ranked play is coming soon')}</p>
          </div>
          {mine && (
            <div className="row">
              <button className="secondary" onClick={onAccount}>{t('Account and security')}</button>
              <button className="secondary" onClick={onLogOut}>{t('Log out')}</button>
            </div>
          )}
        </div>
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
        <dl className="headline">
          <div><dt>{t('Win rate')}</dt><dd>{rate}%</dd></div>
          <div><dt>{t('Games finished')}</dt><dd>{profile.played}</dd></div>
          <div><dt>{t('Wins')}</dt><dd className="good">{profile.wins}</dd></div>
          <div><dt>{t('Losses')}</dt><dd className="bad">{profile.played - profile.wins}</dd></div>
          {mine && <div><dt>{t('Puzzles solved')}</dt><dd>{facts.solved}</dd></div>}
          {mine && <div><dt>{t('Day streak')}</dt><dd>{facts.streak}</dd></div>}
        </dl>
      </section>

      <div className="chips" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {t(label)}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="error">{error}</p>}

      {tab === 'overview' && (
        <div className="columns">
          <section className="card">
            <h3>{t('Recent form')}</h3>
            {profile.form?.length ? (
              <ol className="form-strip">
                {profile.form.map((won, i) => (
                  <li key={i} className={won ? 'won' : 'lost'}>{t(won ? 'Won' : 'Lost')}</li>
                ))}
              </ol>
            ) : (
              <p className="hint">{t('No games yet.')}</p>
            )}
          </section>
          <section className="card">
            <h3>{t('By board size')}</h3>
            {profile.sizes.map((s) => (
              <div className="size-row" key={s.size}>
                <span>{s.size} × {s.size}</span>
                <span className="bar" aria-hidden="true"><i style={{ width: `${s.played ? (100 * s.wins) / s.played : 0}%` }} /></span>
                <small>{t('{wins} won of {played}', s)}</small>
              </div>
            ))}
          </section>
        </div>
      )}

      {tab === 'overview' && mine && <PuzzleProgress />}

      {tab === 'games' && (
        <section className="card">
          {games.length === 0 && <p className="hint">{t('No games yet.')}</p>}
          <ul className="plain">
            {games.slice(0, 20).map((game) => (
              <li key={game.id} className={`match ${!game.over ? '' : game.winner === game.human ? 'won' : 'lost'}`}>
                <span>{t('{size} × {size} as {colour} · {date}', { size: game.size, colour: t(capitalise(game.human)), date: day(game.created_at) })}</span>
                <span className="tag">{t(!game.over ? 'Unfinished' : game.winner === game.human ? 'Won' : 'Lost')}</span>
                <button className="secondary" onClick={() => getMyReplay(game.id).then(setReplay).catch((e) => setError(e.message))}>
                  {t('Review')}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'awards' && (
        <section className="card">
          <Awards facts={facts} own={mine} />
        </section>
      )}
    </div>
  )
}
