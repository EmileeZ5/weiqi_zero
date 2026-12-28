import { useEffect, useMemo, useState } from 'react'
import games from '../history-games.json'
import { getLibraryGame, getRecord } from '../api.js'
import { replayFrames } from '../replay.js'

// A game record by name (the server's records) or by its number in the library.
export function useRecord(record, library) {
  const [state, setState] = useState({})
  const key = library ?? record
  useEffect(() => {
    if (games[record]) { setState({ key, found: games[record] }); return }
    const asked = library ? getLibraryGame(library) : getRecord(record)
    asked.then((found) => setState({ key, found })).catch(() => setState({ key, failed: true }))
  }, [record, library, key])
  const found = state.key === key ? state.found ?? null : null
  const frames = useMemo(() => found && replayFrames(found), [found])
  return { found, frames, failed: state.key === key && Boolean(state.failed) }
}
