import { useEffect, useRef } from 'react'
import { isDark, saveSetting, useSettings } from './settings.js'
import { THEMES } from './themes.js'
import { LANGUAGES, t } from './i18n.js'

const BOARDS = [
  ['wood', 'Match theme'],
  ['slate', 'Slate'],
  ['jade', 'Jade'],
]

function Switch({ label, checked, onChange }) {
  return (
    <label className="switch">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" />
    </label>
  )
}

export default function SettingsDialog({ onClose }) {
  const settings = useSettings()
  const close = useRef(null)

  useEffect(() => {
    close.current.focus()
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card dialog" role="dialog" aria-modal="true" aria-label={t('Settings')}>
        <header>
          <h2>{t('Settings')}</h2>
          <button ref={close} className="secondary" onClick={onClose}>{t('Done')}</button>
        </header>
        <fieldset className="segmented">
          <legend>{t('Language')}</legend>
          <div>
            {LANGUAGES.map(([code, label]) => (
              <label key={code} lang={code}>
                <input type="radio" name="language" checked={settings.language === code} onChange={() => saveSetting('language', code)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="segmented">
          <legend>{t('Counting rules')}</legend>
          <div>
            {[['chinese', 'Chinese (area)'], ['japanese', 'Japanese (territory)']].map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="scoring" checked={settings.scoring === value} onChange={() => saveSetting('scoring', value)} />
                <span>{t(label)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="hint">{t('Applies to games you start from now on.')}</p>
        <fieldset className="themes">
          <legend>{t('Theme')}</legend>
          {THEMES.map((theme) => {
            const { id, name } = theme
            const [bg, hill, wood] = isDark(settings.theme) ? theme.dark : theme.light
            return (
            <label key={id}>
              <input type="radio" name="theme" checked={settings.palette === id} onChange={() => saveSetting('palette', id)} />
              <span className="swatch" aria-hidden="true" style={{ background: `linear-gradient(135deg, ${bg} 50%, ${hill} 50%)` }}>
                <i style={{ background: wood }} />
              </span>
              {t(name)}
            </label>
            )
          })}
        </fieldset>
        <Switch label={t('Stone sounds (press M anywhere)')} checked={settings.sound} onChange={(v) => saveSetting('sound', v)} />
        <Switch label={t('Board coordinates')} checked={settings.coordinates} onChange={(v) => saveSetting('coordinates', v)} />
        <Switch label={t('Stone animations')} checked={settings.animations} onChange={(v) => saveSetting('animations', v)} />
        <Switch label={t('Moving background')} checked={settings.background} onChange={(v) => saveSetting('background', v)} />
        <fieldset className="segmented">
          <legend>{t('Board')}</legend>
          <div>
            {BOARDS.map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="board" checked={settings.boardStyle === value} onChange={() => saveSetting('boardStyle', value)} />
                <span>{t(label)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  )
}
