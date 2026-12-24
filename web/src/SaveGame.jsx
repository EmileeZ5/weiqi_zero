import { useState } from 'react'
import { downloadSgf, replayUrl } from './sgf.js'
import { t } from './i18n.js'

// Keep a game: as a file, and as a link when the server holds it and it is over.
export default function SaveGame({ replay, linkId }) {
  const [copied, setCopied] = useState(false)
  const [blocked, setBlocked] = useState(false) // no clipboard: show the link instead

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
      <button onClick={() => downloadSgf(replay)}>{t('Download SGF')}</button>
      {linkId && <button onClick={copy}>{t(copied ? 'Copied!' : 'Copy link')}</button>}
      {blocked && (
        <input readOnly value={replayUrl(linkId)} aria-label={t('Copy link')} onFocus={(e) => e.target.select()} />
      )}
    </div>
  )
}
