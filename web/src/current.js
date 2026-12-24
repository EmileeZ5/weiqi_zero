// Remembers the unfinished game, so leaving the page never loses it.
const KEY = 'weiqi_current'

export const getCurrent = () => window.localStorage.getItem(KEY)

export function keepCurrent(game) {
  if (game.over) {
    if (getCurrent() === game.id) window.localStorage.removeItem(KEY)
  } else if (game.you !== null) {
    window.localStorage.setItem(KEY, game.id)
  }
}

export const forgetCurrent = () => window.localStorage.removeItem(KEY)
