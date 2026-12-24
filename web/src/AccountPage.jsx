import { useEffect, useState } from 'react'
import { changePassword, deleteAccount, endOtherSessions, getMyGames, getSessions } from './api.js'
import { capitalise } from './board.js'
import { locale, t } from './i18n.js'

const day = (iso) => new Date(iso).toLocaleDateString(locale(), { dateStyle: 'medium' })
const moment = (iso) =>
  new Date(iso).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })

function Password({ label, value, onChange, autoComplete = 'new-password' }) {
  return (
    <label>
      {t(label)}
      <input type="password" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} maxLength={128} required />
    </label>
  )
}

function ChangePassword({ onChanged }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (next !== again) return setMessage({ bad: true, text: t('The new passwords do not match.') })
    if (next.length < 8) return setMessage({ bad: true, text: t('Use at least 8 characters.') })
    setBusy(true)
    try {
      await changePassword(current, next)
      setCurrent('')
      setNext('')
      setAgain('')
      setMessage({ text: t('Password changed. Other devices have been signed out.') })
      onChanged()
    } catch (e) {
      setMessage({ bad: true, text: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card" aria-labelledby="password-title">
      <h3 id="password-title">{t('Password')}</h3>
      <form className="stack" onSubmit={submit}>
        <Password label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
        <Password label="New password" value={next} onChange={setNext} />
        <Password label="Repeat new password" value={again} onChange={setAgain} />
        {message && (
          <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'error' : 'hint'}>{message.text}</p>
        )}
        <button type="submit" disabled={busy}>{t('Change password')}</button>
      </form>
    </section>
  )
}

function DeleteAccount({ user, onDeleted }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)

  async function submit(event) {
    event.preventDefault()
    try {
      await deleteAccount(password)
      onDeleted()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <section className="card danger" aria-labelledby="delete-title">
      <h3 id="delete-title">{t('Delete account')}</h3>
      <p className="hint">{t('Removes {name}, your ratings and your saved games. This cannot be undone.', { name: user.username })}</p>
      {open ? (
        <form className="stack" onSubmit={submit}>
          <Password label="Enter your password to confirm" value={password} onChange={setPassword} autoComplete="current-password" />
          {error && <p role="alert" className="error">{error}</p>}
          <div className="row">
            <button type="submit" className="destructive">{t('Delete for good')}</button>
            <button type="button" className="secondary" onClick={() => setOpen(false)}>{t('Keep my account')}</button>
          </div>
        </form>
      ) : (
        <button className="secondary" onClick={() => setOpen(true)}>{t('Delete account…')}</button>
      )}
    </section>
  )
}

// Everything about your account: ratings, games, password and where you are signed in.
export default function AccountPage({ user, onLogOut, onDeleted }) {
  const [sessions, setSessions] = useState([])
  const [games, setGames] = useState([])
  const [error, setError] = useState(null)

  const loadSessions = () => {
    getSessions().then(setSessions).catch((e) => setError(e.message))
  }
  useEffect(() => {
    loadSessions()
    getMyGames().then(setGames).catch((e) => setError(e.message))
  }, [])

  const others = sessions.filter((s) => !s.current).length

  return (
    <div className="account">
      <section className="card profile-head">
        <span className="avatar big" aria-hidden="true">{user.username[0].toUpperCase()}</span>
        <h2>{user.username}</h2>
        <button className="secondary" onClick={onLogOut}>{t('Sign out')}</button>
      </section>

      {error && <p role="alert" className="error">{error}</p>}

      <div className="account-grid">
        <ChangePassword onChanged={loadSessions} />

        <section className="card" aria-labelledby="sessions-title">
          <h3 id="sessions-title">{t('Where you’re signed in')}</h3>
          <ul className="plain">
            {sessions.map((session, i) => (
              <li key={i}>
                <span>{t('Signed in {when}', { when: moment(session.signed_in_at) })}</span>
                {session.current && <span className="tag">{t('This device')}</span>}
              </li>
            ))}
          </ul>
          <button
            className="secondary"
            disabled={others === 0}
            onClick={() => endOtherSessions().then(loadSessions).catch((e) => setError(e.message))}
          >
            {t('Sign out everywhere else')}
          </button>
        </section>

        <section className="card" aria-labelledby="games-title">
          <h3 id="games-title">{t('Recent games against the computer')}</h3>
          {games.length === 0 && <p className="hint">{t('No games yet.')}</p>}
          <ul className="plain">
            {games.slice(0, 10).map((game) => (
              <li key={game.id}>
                <span>{t('{size} × {size} as {colour} · {date}', { size: game.size, colour: t(capitalise(game.human)), date: day(game.created_at) })}</span>
                <span className="tag">
                  {t(!game.over ? 'Unfinished' : game.winner === game.human ? 'Won' : 'Lost')}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <DeleteAccount user={user} onDeleted={onDeleted} />
      </div>
    </div>
  )
}
