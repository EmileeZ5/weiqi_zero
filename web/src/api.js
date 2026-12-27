// Talks to the FastAPI server in weiqi_zero/server/app.py.
import { getToken, setToken } from './session.js'
import { t } from './i18n.js'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function request(path, options = {}, seatToken = null) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (seatToken) headers['X-Seat-Token'] = seatToken

  let response
  // 503: the computer has a queue and nothing was saved, so it is safe to ask again.
  for (let attempt = 1; ; attempt++) {
    try {
      response = await fetch(BASE + path, { ...options, headers })
    } catch {
      throw new Error(t('Could not reach the server. Is it running?'))
    }
    if (response.status !== 503 || attempt === 3) break
    await new Promise((done) => setTimeout(done, attempt * 1500))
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
    // A login that has run out would otherwise fail every request until a reload.
    if (response.status === 401 && detail === 'invalid or expired token') {
      setToken(null)
      window.dispatchEvent(new Event('weiqi:signed-out'))
    }
    const error = new Error(t(detail))
    error.status = response.status
    throw error
  }
  return response.status === 204 ? null : response.json()
}

const post = (path, body, seatToken = null) =>
  request(
    path,
    { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) },
    seatToken,
  )

// mode is 'ai' (default), 'local' (two people, one screen) or 'online' (invite a friend)
const toJudge = ({ size, komi, black_setup, white_setup, moves }) =>
  ({ size, komi: komi ?? null, black_setup, white_setup, moves: moves.map(({ color, point }) => ({ color, point })) })
export const analyseGame = (replay) => post('/analysis/leads', toJudge(replay))
// move counts from 1.
export const reviewMove = (replay, move) => post('/analysis/move', { ...toJudge(replay), move })

export const createGame = (size, color, mode = 'ai', rules = {}) =>
  post('/games', { size, color, mode, ...rules })

export const resignGame = (id, seatToken = null) =>
  request(`/games/${id}/resign`, { method: 'POST' }, seatToken)

export const offerDraw = (id, seatToken = null) =>
  request(`/games/${id}/draw`, { method: 'POST' }, seatToken)

export const declineDraw = (id, seatToken = null) =>
  request(`/games/${id}/draw/decline`, { method: 'POST' }, seatToken)

export const getGame = (id, seatToken = null) => request(`/games/${id}`, {}, seatToken)

// An invite link does this: take the free seat. The reply holds your seat_token.
export const joinGame = (id) => post(`/games/${id}/join`)

// move is { row, col } or { is_pass: true }. Online games also need your seat token.
export const playMove = (id, move, seatToken = null) =>
  post(`/games/${id}/move`, move, seatToken)

export const register = (username, password) => post('/auth/register', { username, password })
export const login = (username, password) => post('/auth/login', { username, password })
export const logout = () => post('/auth/logout')
export const getMe = () => request('/auth/me')
export const getLeaderboard = (size) => request(`/leaderboard?size=${size}`)

// Account security
export const changePassword = (current_password, new_password) =>
  request('/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ current_password, new_password }),
  })
export const getSessions = () => request('/auth/sessions')
export const endOtherSessions = () => post('/auth/sessions/end-others')
export const deleteAccount = (password) => post('/auth/account/delete', { password })
export const changeAvatar = (avatar) =>
  request('/users/me/avatar', { method: 'PUT', body: JSON.stringify({ avatar }) })
export const getOpponent = () => request('/opponent')
export const getMyGames = () => request('/users/me/games')

export const getGameReplay = (id) => request(`/games/${encodeURIComponent(id)}/replay`)

// Players
export const changeBio = (bio) => request('/users/me/bio', { method: 'PUT', body: JSON.stringify({ bio }) })

export const findPlayers = (start) => request(`/users?q=${encodeURIComponent(start)}`)

export const getProfile = (username) => request(`/users/${encodeURIComponent(username)}`)

export const getMyReplay = (id) => request(`/users/me/games/${encodeURIComponent(id)}`)

// Home screen
export const getNews = () => request('/news')

// Game records and puzzles
export const getRecords = () => request('/records')
export const getLibrary = (filters) => request(`/library?${new URLSearchParams(filters)}`)
export const getLibraryGame = (id) => request(`/library/${encodeURIComponent(id)}`)
export const getRecord = (id) => request(`/records/${encodeURIComponent(id)}`)
export const replayRecord = (sgf) => post('/records/replay', { sgf })
export const getPuzzles = () => request('/puzzles')
export const tryPuzzle = (id, moves) => post(`/puzzles/${id}/try`, { moves })
export const getPuzzleHint = (id, moves) => post(`/puzzles/${id}/hint`, { moves })
export const getActivePlayers = () => request('/players/active')
