import Avatar from './Avatar.jsx'
import { useEffect, useState } from 'react'
import { changePassword, deleteAccount, endOtherSessions, getSessions } from './api.js'
import { locale, t } from './i18n.js'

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

// One setting: what it is on the left, the button on the right, any form underneath.
function Row({ id, title, hint, action, danger, children }) {
  return (
    <section className={danger ? 'setting danger' : 'setting'} aria-labelledby={id}>
      <div className="setting-head">
        <div>
          <h3 id={id}>{t(title)}</h3>
          {hint && <p className="hint">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function ChangePassword({ onChanged }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  function close() {
    setOpen(false)
    setCurrent('')
    setNext('')
    setAgain('')
    setMessage(null)
  }

  async function submit(event) {
    event.preventDefault()
    if (next !== again) return setMessage({ bad: true, text: t('The new passwords do not match.') })
    if (next.length < 8) return setMessage({ bad: true, text: t('Use at least 8 characters.') })
    setBusy(true)
    try {
      await changePassword(current, next)
      close()
      setMessage({ text: t('Password changed. Other devices have been signed out.') })
      onChanged()
    } catch (e) {
      setMessage({ bad: true, text: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Row
      id="password-title"
      title="Password"
      hint={t('Changing it signs out your other devices.')}
      action={!open && (
        <button className="secondary" onClick={() => { setMessage(null); setOpen(true) }}>{t('Change password')}</button>
      )}
    >
      {message && (
        <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'error' : 'hint'}>{message.text}</p>
      )}
      {open && (
        <form className="stack" onSubmit={submit}>
          <Password label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
          <Password label="New password" value={next} onChange={setNext} />
          <Password label="Repeat new password" value={again} onChange={setAgain} />
          <div className="row">
            <button type="submit" disabled={busy}>{t('Change password')}</button>
            <button type="button" className="secondary" onClick={close}>{t('Cancel')}</button>
          </div>
        </form>
      )}
    </Row>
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
    <Row
      id="delete-title"
      danger
      title="Delete account"
      hint={t('Removes {name}, your ratings and your saved games. This cannot be undone.', { name: user.username })}
      action={!open && <button className="secondary" onClick={() => setOpen(true)}>{t('Delete account…')}</button>}
    >
      {open && (
        <form className="stack" onSubmit={submit}>
          <Password label="Enter your password to confirm" value={password} onChange={setPassword} autoComplete="current-password" />
          {error && <p role="alert" className="error">{error}</p>}
          <div className="row">
            <button type="submit" className="destructive">{t('Delete for good')}</button>
            <button type="button" className="secondary" onClick={() => setOpen(false)}>{t('Keep my account')}</button>
          </div>
        </form>
      )}
    </Row>
  )
}

// Your password, where you are signed in, and deleting the account.
export default function AccountPage({ user, onBack, onLogOut, onDeleted }) {
  const [sessions, setSessions] = useState([])
  const [error, setError] = useState(null)

  const loadSessions = () => {
    getSessions().then(setSessions).catch((e) => setError(e.message))
  }
  useEffect(() => {
    loadSessions()
  }, [])

  const others = sessions.filter((s) => !s.current).length

  return (
    <div className="account">
      <div className="card settings-card">
        <button className="link back" onClick={onBack}>{t('← Profile')}</button>
        <header>
          <Avatar name={user.username} cat={user.avatar} className="avatar big" />
          <div>
            <h2>{user.username}</h2>
            <p className="hint">{t('Account and security')}</p>
          </div>
          <button className="secondary" onClick={onLogOut}>{t('Sign out')}</button>
        </header>

        {error && <p role="alert" className="error">{error}</p>}

        <ChangePassword onChanged={loadSessions} />

        <Row
          id="sessions-title"
          title="Where you’re signed in"
          action={others > 0 && (
            <button className="secondary" onClick={() => endOtherSessions().then(loadSessions).catch((e) => setError(e.message))}>
              {t('Sign out everywhere else')}
            </button>
          )}
        >
          <ul className="plain">
            {sessions.map((session, i) => (
              <li key={i}>
                <span>{t('Signed in {when}', { when: moment(session.signed_in_at) })}</span>
                {session.current && <span className="tag">{t('This device')}</span>}
              </li>
            ))}
          </ul>
        </Row>

        <DeleteAccount user={user} onDeleted={onDeleted} />
      </div>
    </div>
  )
}
