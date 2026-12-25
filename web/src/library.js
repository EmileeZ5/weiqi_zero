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

// Keep a game under "My games", in no folder. The same record is never added twice.
export function addToLibrary(game) {
  const library = loadLibrary()
  if (library.games.some((kept) => kept.sgf === game.sgf)) return
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  saveLibrary({ ...library, games: [{ id, folder: '', ...game }, ...library.games] })
}

// Every word typed has to appear somewhere in the game's details.
export function matches(game, query) {
  const text = [game.black, game.white, game.event, game.date, game.result, game.name]
    .join(' ')
    .toLowerCase()
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}
