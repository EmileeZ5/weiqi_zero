import { yearOf } from './sgf.js'
import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import Library from './Library.jsx'
import { useHasLibrary } from './useHasLibrary.js'
import ReplayViewer from './ReplayViewer.jsx'
import { getRecord, getRecords, replayRecord } from './api.js'
import { loadLibrary, matches, saveLibrary } from './library.js'
import { t } from './i18n.js'

const CLASSICS = 'classics' // the games that come with the site
const ALL = 'all' // everything you imported
const RECORDS = 'records' // every game on record, to search

// Past games to study: the site's classics, the searchable library, and your own,
// in folders. A search handed in opens the library with it.
export default function Games({ initialId = null, initialSearch = null }) {
  const [classics, setClassics] = useState([])
  const [library, setLibrary] = useState(loadLibrary)
  const searchable = useHasLibrary()
  const [folder, setFolder] = useState(initialSearch ? RECORDS : CLASSICS)
  const [query, setQuery] = useState('')
  const [newFolder, setNewFolder] = useState('')
  const [replay, setReplay] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    getRecords().then(setClassics).catch((e) => setError(e.message))
    if (initialId) getRecord(initialId).then(setReplay).catch((e) => setError(e.message))
  }, [initialId])

  function keep(next) {
    try {
      saveLibrary(next)
      setLibrary(next)
    } catch (e) {
      setError(e.message)
    }
  }

  const open = (load) => {
    setError(null)
    load().then(setReplay).catch((e) => setError(e.message))
  }

  async function importFiles(files) {
    setError(null)
    setNotice(null)
    const added = []
    const failed = []
    for (const file of files) {
      try {
        const sgf = await file.text()
        const { size, black, white, result, date, event, moves } = await replayRecord(sgf)
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name.replace(/\.sgf$/i, ''),
          folder: library.folders.includes(folder) ? folder : '',
          size, black, white, result, date, event,
          moves: moves.length,
          sgf,
        })
      } catch (e) {
        failed.push(`${file.name}: ${e.message}`)
      }
    }
    if (added.length > 0) {
      keep({ ...library, games: [...added, ...library.games] })
      if (!library.folders.includes(folder)) setFolder(ALL)
      setNotice(t('Games added to {folder}: {n}', { folder: destination, n: added.length }))
    }
    if (failed.length > 0) setError(t('Could not import {files}', { files: failed.join('; ') }))
  }

  function addFolder(event) {
    event.preventDefault()
    const name = newFolder.trim()
    if (!name || library.folders.includes(name) || [CLASSICS, ALL, RECORDS].includes(name)) return
    keep({ ...library, folders: [...library.folders, name] })
    setFolder(name)
    setNewFolder('')
  }

  function removeFolder() {
    // Its games stay in your library, just outside any folder.
    keep({
      folders: library.folders.filter((name) => name !== folder),
      games: library.games.map((g) => (g.folder === folder ? { ...g, folder: '' } : g)),
    })
    setFolder(ALL)
  }

  // Where an import will land: the open folder, otherwise just "My games".
  const destination = library.folders.includes(folder) ? folder : t('My games')

  const change = (id, fields) =>
    keep({ ...library, games: library.games.map((g) => (g.id === id ? { ...g, ...fields } : g)) })

  const remove = (game) => {
    if (window.confirm(t('Remove {game} from your library?', { game: `${game.black} vs ${game.white}` }))) {
      keep({ ...library, games: library.games.filter((g) => g.id !== game.id) })
    }
  }

  if (replay) return <ReplayViewer replay={replay} onClose={() => setReplay(null)} />

  const mine = folder === ALL ? library.games : library.games.filter((g) => g.folder === folder)
  const shown = (folder === CLASSICS ? classics : mine).filter((g) => matches(g, query))
  const title = folder === CLASSICS ? t('Classic games') : folder === ALL ? t('My games') : folder

  const entry = (value, label, count) => (
    <button
      key={value}
      className={library.folders.includes(value) ? 'subfolder' : undefined}
      aria-current={folder === value}
      onClick={() => {
        setNotice(null)
        setFolder(value)
      }}
    >
      <span>{label}</span>
      <span>{count}</span>
    </button>
  )

  return (
    <div className="library">
      <nav className="card folders" aria-label={t('Folders')}>
        {entry(CLASSICS, t('Classic games'), classics.length)}
        {searchable && entry(RECORDS, t('Game library'), '')}
        {entry(ALL, t('My games'), library.games.length)}
        {library.folders.map((name) =>
          entry(name, name, library.games.filter((g) => g.folder === name).length),
        )}
        <form onSubmit={addFolder}>
          <input
            aria-label={t('New folder name')}
            placeholder={t('New folder')}
            value={newFolder}
            maxLength={40}
            onChange={(e) => setNewFolder(e.target.value)}
          />
          <button type="submit">{t('Add')}</button>
        </form>
        <label className="file-button import-games">
          {t('Import games')}
          <input
            type="file"
            accept=".sgf"
            multiple
            onChange={(event) => {
              const files = [...event.target.files]
              event.target.value = ''
              importFiles(files)
            }}
          />
        </label>
        <p className="import-target">{t('Imports go into')} <strong>{destination}</strong></p>
      </nav>

      {folder === RECORDS ? <Library initial={initialSearch ?? {}} /> : <section className="card" aria-label={title}>
        <div className="toolbar">
          <h2>{title}</h2>
          {library.folders.includes(folder) && (
            <button className="link" onClick={removeFolder}>{t('Delete folder')}</button>
          )}
        </div>
        <label className="games-search">
          <Icon name="search" />
          <input
            type="search"
            aria-label={t('Search games')}
            placeholder={t('Search by player, event or year')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {folder === CLASSICS && classics.length > 0 && (
          <p className="hint">
            {t('Famous old games, from')}{' '}
            <a href="https://homepages.cwi.nl/~aeb/go/games/index.html" target="_blank" rel="noreferrer">
              {t('Andries Brouwer’s archive')}
            </a>
          </p>
        )}
        {notice && <p role="status" className="notice">{notice}</p>}
        {error && <p role="alert" className="error">{error}</p>}
        {shown.length === 0 && (
          <p className="hint">
            {t(query ? 'No games match your search.' : 'Nothing here yet. Import .sgf files to add games.')}
          </p>
        )}
        <ul className="rows">
          {shown.map((game) => (
            <li key={game.id} className="game-row">
              <button
                onClick={() => open(() => (game.sgf ? replayRecord(game.sgf) : getRecord(game.id)))}
              >
                <strong>{game.black} vs {game.white}</strong>
                <span>
                  {[game.event, yearOf(game.date), game.result, t('{n} moves', { n: game.moves }), game.name && `${game.name}.sgf`].filter(Boolean).join(' · ')}
                </span>
              </button>
              {game.sgf && (
                <>
                  <select
                    aria-label={t('Folder for {game}', { game: `${game.black} vs ${game.white}` })}
                    value={game.folder}
                    onChange={(e) => change(game.id, { folder: e.target.value })}
                  >
                    <option value="">{t('No folder')}</option>
                    {library.folders.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                  <button className="remove" aria-label={t('Remove {game}', { game: `${game.black} vs ${game.white}` })} onClick={() => remove(game)}>
                    {t('Remove')}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>}
    </div>
  )
}
