import { isDark, saveSetting, useSettings } from './settings.js'
import { t } from './i18n.js'

// Two overlapping stones that trade places: white in front by day, black by night.
export default function ThemeSwitch() {
  const dark = isDark(useSettings().theme)
  return (
    <button
      className="item theme-switch"
      role="switch"
      aria-checked={dark}
      aria-label={t('Dark mode')}
      onClick={() => saveSetting('theme', dark ? 'light' : 'dark')}
    >
      <span className="stones" aria-hidden="true">
        <i className="stone black" />
        <i className="stone white" />
      </span>
      <span>{t(dark ? 'Dark mode' : 'Light mode')}</span>
    </button>
  )
}
