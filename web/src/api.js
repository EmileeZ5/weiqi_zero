// Talks to the FastAPI server in weiqi_zero/server/app.py.

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(BASE + path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
  } catch {
    throw new Error('Could not reach the server. Is it running?')
  }
  if (!response.ok) {
    let detail = response.statusText
    try {
      const body = await response.json()
      detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
    } catch {
      // keep the status text
    }
    throw new Error(detail)
  }
  return response.json()
}

export const createGame = (size, color) =>
  request('/games', { method: 'POST', body: JSON.stringify({ size, color }) })

// move is { row, col } or { is_pass: true }
export const playMove = (id, move) =>
  request(`/games/${id}/move`, { method: 'POST', body: JSON.stringify(move) })
