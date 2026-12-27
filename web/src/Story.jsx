import { useEffect, useState } from 'react'
import ScrollStory from './ScrollStory.jsx'
import { downloadSgf } from './sgf.js'
import { getRecord } from './api.js'
import { t } from './i18n.js'

export default function Story({ game, start, onBack }) {
  const [record, setRecord] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    getRecord(game.record).then(setRecord).catch((e) => setError(e.message))
  }, [game])

  return (
    <>
      <div className="story-bar">
        <button className="link back" onClick={onBack}>{t('← Back to the chapter')}</button>
        {/* These old records don't say how they were counted, so the file doesn't either. */}
        {record && <button className="secondary" onClick={() => downloadSgf(record)}>{t('Download SGF')}</button>}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {record && <ScrollStory game={game} record={record} start={start} />}
    </>
  )
}
