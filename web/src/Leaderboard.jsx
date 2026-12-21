import { useEffect, useState } from 'react'
import { getLeaderboard } from './api.js'

export default function Leaderboard({ me }) {
  const [size, setSize] = useState(9)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    setRows(null)
    setError(null)
    getLeaderboard(size)
      .then((data) => !cancelled && setRows(data))
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [size])

  return (
    <section className="card">
      <h2>Leaderboard</h2>
      <label className="inline">
        Board size
        <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
          <option value={9}>9 x 9</option>
          <option value={13}>13 x 13</option>
          <option value={19}>19 x 19</option>
        </select>
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      {rows && rows.length === 0 && <p className="hint">No rated games yet. Be the first!</p>}
      {rows && rows.length > 0 && (
        <table className="leaderboard">
          <thead>
            <tr><th>#</th><th>Player</th><th>Rating</th><th>Games</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.username} className={row.username === me ? 'me' : ''}>
                <td>{row.rank}</td>
                <td>{row.username}</td>
                <td>{row.rating}</td>
                <td>{row.games}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="hint">Only games against the computer are rated.</p>
    </section>
  )
}
