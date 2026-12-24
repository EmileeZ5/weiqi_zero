// Your puzzle progress, kept in this browser: what you solved and your daily streak.
const SOLVED = 'weiqi_solved'
const STREAK = 'weiqi_streak'

const read = (key, fallback) => {
  try {
    return JSON.parse(window.localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

// The number of the day where you are, so a streak turns over at your midnight.
const today = () => {
  const now = new Date()
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000)
}

export const solvedIds = () => read(SOLVED, [])

export function recordSolve(id) {
  const all = [...new Set([...solvedIds(), id])]
  window.localStorage.setItem(SOLVED, JSON.stringify(all))
  const { day, count } = read(STREAK, { day: 0, count: 0 })
  if (day !== today()) {
    window.localStorage.setItem(STREAK, JSON.stringify({ day: today(), count: day === today() - 1 ? count + 1 : 1 }))
  }
  return all
}

// Days in a row with a puzzle solved; it lapses after a missed day.
export function streak() {
  const { day, count } = read(STREAK, { day: 0, count: 0 })
  return day >= today() - 1 ? count : 0
}
