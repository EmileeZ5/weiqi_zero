import Avatar from './Avatar.jsx'
import Icon from './Icon.jsx'
import { useEffect, useState } from 'react'
import { findPlayers, getActivePlayers } from './api.js'
import { t } from './i18n.js'

const RECENT = 'weiqi_viewed'

const viewed = () => {
  try {
    return JSON.parse(window.localStorage.getItem(RECENT)) ?? []
  } catch {
    return []
  }
}

// Find a player by name; the list updates as you type.
export default function SearchPage({ onPlayer }) {
  const [query, setQuery] = useState('')
  const [names, setNames] = useState(null) // null until there is something to show
  const [error, setError] = useState(null)
  const [active, setActive] = useState([])
  const [recent] = useState(viewed)

  useEffect(() => {
    Promise.resolve(getActivePlayers())
      .then((found) => setActive(found ?? []))
      .catch(() => {}) // searching still works without the list
  }, [])

  const open = (name) => {
    const next = [name, ...recent.filter((other) => other !== name)].slice(0, 6)
    window.localStorage.setItem(RECENT, JSON.stringify(next))
    onPlayer(name)
  }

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
    <div className="profile search-page">
      <article className="card ledger">
        <section className="ledger-section search-ledger">
          <h2>{t('Find a player')}</h2>
          <label className="find-field">
            <Icon name="search" />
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
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          {names?.length === 0 && query.trim() && (
            <div className="no-match" role="status">
              <Icon name="search" />
              <p>{t('No player called “{name}”', { name: query.trim() })}</p>
              <small>{t('Try the first few letters of their name.')}</small>
            </div>
          )}
          <ul className="rows">
            {names?.map((name) => (
              <li key={name}>
                <button className="found" onClick={() => open(name)}>
                  <span className="avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
                  {name}
                </button>
              </li>
            ))}
          </ul>
          {!query.trim() && recent.length > 0 && (
            <div className="recent">
              <h3>{t('Recently viewed')}</h3>
              <div className="chips">
                {recent.map((name) => (
                  <button key={name} className="chip" onClick={() => open(name)}>{name}</button>
                ))}
              </div>
            </div>
          )}
          {!query.trim() && active.length > 0 && (
            <div className="active-players">
              <h3>{t('Most active players')}</h3>
              <ul className="rows">
                {active.map((player) => (
                  <li key={player.username}>
                    <button className="found" onClick={() => open(player.username)}>
                      <Avatar name={player.username} cat={player.avatar} />
                      <span className="name">{player.username}</span>
                      <small>{t('{wins} won of {played}', player)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </article>
    </div>
  )
}
