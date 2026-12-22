import { useState } from 'react'

// Log in or register. `onSubmit(mode, username, password)` should throw on failure.
export default function AuthPanel({ onSubmit }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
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
      <h2>{registering ? 'Create an account' : 'Log in'}</h2>
      <label>
        Username
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={registering ? 'new-password' : 'current-password'}
          required
        />
      </label>
      {registering && (
        <p className="hint">3 to 32 letters, numbers or underscores. Password: at least 8 characters.</p>
      )}
      <button type="submit" disabled={busy}>
        {busy ? 'Please wait…' : registering ? 'Register' : 'Log in'}
      </button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setMode(registering ? 'login' : 'register')
          setError(null)
        }}
      >
        {registering ? 'I already have an account' : 'Create an account'}
      </button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  )
}
