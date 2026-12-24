import { useEffect, useState } from 'react'
import { findPlayers } from './api.js'
import { t } from './i18n.js'

// Find a player by name; the list updates as you type.
export default function SearchPage({ onPlayer }) {
  const [query, setQuery] = useState('')
  const [names, setNames] = useState(null) // null until there is something to show
  const [error, setError] = useState(null)

  useEffect(() => {
    const start = query.trim()
    setError(null)
    if (!start) {
      setNames(null)
      return undefined
    }
    let cancelled = false
    // Wait for a pause in typing before asking the server.
    const timer = setTimeout(() => {
      findPlayers(start)
        .then((found) => !cancelled && setNames(found))
        .catch((e) => !cancelled && setError(e.message))
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  return (
    <div className="account">
      <section className="card">
        <h2>{t('Find a player')}</h2>
        <input
          type="search"
          className="find-box"
          aria-label={t('Username')}
          placeholder={t('Username')}
          value={query}
          maxLength={32}
          autoFocus
          onChange={(e) => setQuery(e.target.value)}
        />
        {error && <p role="alert" className="error">{error}</p>}
        {names?.length === 0 && <p className="hint">{t('no such player')}</p>}
        <ul className="rows">
          {names?.map((name) => (
            <li key={name}>
              <button className="found" onClick={() => onPlayer(name)}>
                <span className="avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
                {name}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
