import { useEffect, useRef } from 'react'
import { isDark, saveSetting, useSettings } from './settings.js'
import { TRACKS, trackAfter, trackFor } from './music.js'
import { THEMES } from './themes.js'
import { LANGUAGES, t } from './i18n.js'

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
        <fieldset className="music">
          <legend>{t('Music')}</legend>
          <Switch label={t('Background music')} checked={settings.music} onChange={(v) => saveSetting('music', v)} />
          <ol aria-label={t('Playlist')}>
            {TRACKS.map(({ id, name }) => (
              <li key={id}>
                <button
                  className="track"
                  aria-current={trackFor(settings.track).id === id}
                  onClick={() => {
                    saveSetting('track', id)
                    saveSetting('music', true)
                  }}
                >
                  <span aria-hidden="true">{settings.music && trackFor(settings.track).id === id ? '♪' : '▷'}</span>
                  {name}
                </button>
              </li>
            ))}
          </ol>
          <div className="music-controls">
            <button className="secondary" aria-label={t('Previous track')} onClick={() => saveSetting('track', trackAfter(settings.track, -1))}>⏮︎</button>
            <button className="secondary" aria-label={t('Next track')} onClick={() => saveSetting('track', trackAfter(settings.track))}>⏭︎</button>
            <input type="range" min="0" max="1" step="0.05" aria-label={t('Music volume')} value={settings.volume} onChange={(e) => saveSetting('volume', Number(e.target.value))} />
          </div>
          <p className="credit">
            {t('Music by')} <a href="https://incompetech.com" target="_blank" rel="noreferrer">Kevin MacLeod</a>
            {' · '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
          </p>
        </fieldset>
        <Switch label={t('Stone sounds')} checked={settings.sound} onChange={(v) => saveSetting('sound', v)} />
        <Switch label={t('Board coordinates')} checked={settings.coordinates} onChange={(v) => saveSetting('coordinates', v)} />
        <Switch label={t('Stone animations')} checked={settings.animations} onChange={(v) => saveSetting('animations', v)} />
        <Switch label={t('Moving background')} checked={settings.background} onChange={(v) => saveSetting('background', v)} />
      </div>
    </div>
  )
}
