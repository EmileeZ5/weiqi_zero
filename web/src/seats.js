// Remembers which seat (colour) this browser holds in each online game, so a
// page refresh does not lose your place. The token is the only proof of the seat.
const KEY = 'weiqi_seats'

function readAll() {
  try {
    return JSON.parse(window.localStorage.getItem(KEY)) ?? {}
  } catch {
    return {}
  }
}

export function getSeat(gameId) {
  return readAll()[gameId] ?? null
}

export function setSeat(gameId, token) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [gameId]: token }))
  } catch {
    // storage is unavailable; the seat just will not survive a refresh
  }
}
