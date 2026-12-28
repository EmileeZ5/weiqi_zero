import { useState } from 'react'
import { t } from './i18n.js'

// Log in or register. `onSubmit(mode, username, password)` should throw on failure.
export default function AuthPanel({ onSubmit, initialMode = 'login', onLegal }) {
  const [mode, setMode] = useState(initialMode)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (mode === 'register' && password !== again) {
      setError(t('The passwords do not match.'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSubmit(mode, username, password)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  const registering = mode === 'register'
  return (
    <form className="card form" onSubmit={submit}>
      <h2>{t(registering ? 'Create an account' : 'Log in')}</h2>
      <label>
        {t('Username')}
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
      </label>
      <label>
        {t('Password')}
        <input
          type={show ? 'text' : 'password'}
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={registering ? 'new-password' : 'current-password'}
          required
        />
      </label>
      {registering && (
        <label>
          {t('Repeat password')}
          <input
            type={show ? 'text' : 'password'}
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
      )}
      <label className="inline">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        {t('Show password')}
      </label>
      {registering && (
        <p className="hint">{t('3 to 32 letters, numbers or underscores. Password: at least 8 characters.')}</p>
      )}
      {registering && <p className="hint">{t('There is no password reset, so keep your password somewhere safe.')}</p>}
      {registering && (
        <p className="hint agree">
          {t('By creating an account you confirm you are 13 or older and accept these:')}{' '}
          <button type="button" className="link" onClick={() => onLegal?.('terms')}>{t('Terms')}</button>{' '}
          <button type="button" className="link" onClick={() => onLegal?.('privacy')}>{t('Privacy')}</button>
        </p>
      )}
      <button type="submit" disabled={busy}>
        {t(busy ? 'Please wait…' : registering ? 'Register' : 'Log in')}
      </button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setMode(registering ? 'login' : 'register')
          setError(null)
        }}
      >
        {t(registering ? 'I already have an account' : 'Create an account')}
      </button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  )
}
