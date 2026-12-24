// Games you have imported, kept in this browser, sorted into folders.
const KEY = 'weiqi_library'

export function loadLibrary() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY))
    return { folders: saved.folders ?? [], games: saved.games ?? [] }
  } catch {
    return { folders: [], games: [] }
  }
}

export function saveLibrary(library) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(library))
  } catch {
    throw new Error('This browser has no room for more games. Remove some first.')
  }
}

// Every word typed has to appear somewhere in the game's details.
export function matches(game, query) {
  const text = [game.black, game.white, game.event, game.date, game.result, game.name]
    .join(' ')
    .toLowerCase()
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}
