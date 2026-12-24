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
    <div className="profile">
      <article className="card ledger">
      <section className="ledger-section search-ledger">
        <h2>{t('Find a player')}</h2>
        <p className="hint">{t('Type the first letters of a username.')}</p>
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
              <button className="found" onClick={() => open(name)}>
                <span className="avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
                {name}
              </button>
            </li>
          ))}
        </ul>
        {recent.length > 0 && (
          <div className="recent">
            <h3>{t('Recently viewed')}</h3>
            <div className="row">
              {recent.map((name) => (
                <button key={name} className="link" onClick={() => open(name)}>{name}</button>
              ))}
            </div>
          </div>
        )}
      </section>
      <section className="ledger-section search-ledger">
        <h3>{t('Most active players')}</h3>
        {active.length === 0 ? (
          <p className="hint">{t('Nobody has finished a game yet. Create an account and be the first.')}</p>
        ) : (
          <table className="players">
            <thead>
              <tr><th>#</th><th>{t('Player')}</th><th>{t('Games finished')}</th><th>{t('Win rate')}</th></tr>
            </thead>
            <tbody>
              {active.map((player, i) => (
                <tr key={player.username}>
                  <td>{i + 1}</td>
                  <td>
                    <button className="found" onClick={() => open(player.username)}>
                      <span className="avatar" aria-hidden="true">{player.username[0].toUpperCase()}</span>
                      {player.username}
                    </button>
                  </td>
                  <td>{player.played}</td>
                  <td>{Math.round((100 * player.wins) / player.played)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      </article>
    </div>
  )
}
