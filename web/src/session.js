// Remembers the login token in the browser between visits.
const KEY = 'weiqi_token'

export function getToken() {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) window.localStorage.setItem(KEY, token)
    else window.localStorage.removeItem(KEY)
  } catch {
    // storage is unavailable (private mode); the login just will not persist
  }
}
