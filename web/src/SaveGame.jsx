import { useState } from 'react'
import { addToLibrary } from './library.js'
import { downloadSgf, replayUrl, sgfName, toSgf } from './sgf.js'
import { t } from './i18n.js'

// Keep a game: as a file and under My games, and as a link when the server holds it.
export default function SaveGame({ replay, linkId }) {
  const [copied, setCopied] = useState(false)
  const [blocked, setBlocked] = useState(false) // no clipboard: show the link instead

  const [saved, setSaved] = useState(null) // what happened to the copy in My games

  function save() {
    downloadSgf(replay)
    const { size, black, white, result, date, event, moves } = replay
    try {
      addToLibrary({ name: sgfName(replay), size, black, white, result, date, event, moves: moves.length, sgf: toSgf(replay) })
      setSaved(t('Saved to My games'))
    } catch (e) {
      setSaved(e.message)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(replayUrl(linkId))
      setCopied(true)
    } catch {
      setBlocked(true)
    }
  }

  return (
    <div className="save-game">
      <button onClick={save}>{t('Download SGF')}</button>
      {linkId && <button onClick={copy}>{t(copied ? 'Copied!' : 'Copy link')}</button>}
      {blocked && (
        <input readOnly value={replayUrl(linkId)} aria-label={t('Copy link')} onFocus={(e) => e.target.select()} />
      )}
      {saved && <p role="status" className="hint">{saved}</p>}
    </div>
  )
}
