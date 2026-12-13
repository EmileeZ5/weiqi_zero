// Talks to the FastAPI server in weiqi_zero/server/app.py.
import { getToken } from './session.js'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(BASE + path, { ...options, headers })
  } catch {
    throw new Error('Could not reach the server. Is it running?')
  }
  if (!response.ok) {
    let detail = response.statusText
    try {
      const body = await response.json()
      if (typeof body.detail === 'string') detail = body.detail
      else if (Array.isArray(body.detail)) detail = body.detail.map((d) => d.msg).join('; ')
    } catch {
      // keep the status text
    }
    const error = new Error(detail)
    error.status = response.status
    throw error
  }
  return response.status === 204 ? null : response.json()
}

const post = (path, body) =>
  request(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const createGame = (size, color) => post('/games', { size, color })

// move is { row, col } or { is_pass: true }
export const playMove = (id, move) => post(`/games/${id}/move`, move)

export const register = (username, password) => post('/auth/register', { username, password })
export const login = (username, password) => post('/auth/login', { username, password })
export const logout = () => post('/auth/logout')
export const getMe = () => request('/auth/me')
export const getLeaderboard = (size) => request(`/leaderboard?size=${size}`)
