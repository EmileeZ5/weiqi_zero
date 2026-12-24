import { useSyncExternalStore } from 'react'

// The visitor's choices, kept in this browser and applied to the whole page.
const KEY = 'weiqi_settings'
const LANGUAGE_CODES = ['en', 'zh', 'ja', 'ko']
// Start in the visitor's own language if the site speaks it.
const browserLanguage = () => {
  const code = window.navigator.language?.slice(0, 2)
  return LANGUAGE_CODES.includes(code) ? code : 'en'
}
const DEFAULTS = { language: browserLanguage(), theme: 'system', palette: 'original', sound: true, coordinates: true, animations: true, background: true, music: false, track: 'gymnopedie-1', volume: 0.3 }

const read = () => {
  try {
    return window.localStorage.getItem(KEY) ?? '{}'
  } catch {
    return '{}'
  }
}

export function getSettings() {
  try {
    const saved = { ...DEFAULTS, ...JSON.parse(read()) }
    if (!LANGUAGE_CODES.includes(saved.language)) saved.language = DEFAULTS.language
    return saved
  } catch {
    return { ...DEFAULTS }
  }
}

const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)')

export const isDark = (theme) => (theme === 'system' ? Boolean(systemDark()?.matches) : theme === 'dark')

// The stylesheet reads these from the <html> element.
export function applySettings(settings = getSettings()) {
  const { dataset } = document.documentElement
  dataset.theme = isDark(settings.theme) ? 'dark' : 'light'
  dataset.palette = settings.palette
  document.documentElement.lang = settings.language
  dataset.coordinates = settings.coordinates ? 'on' : 'off'
  dataset.animations = settings.animations ? 'on' : 'off'
}

const listeners = new Set()
export const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function saveSetting(name, value) {
  const next = { ...getSettings(), [name]: value }
  window.localStorage.setItem(KEY, JSON.stringify(next))
  applySettings(next)
  listeners.forEach((listener) => listener())
}

systemDark()?.addEventListener('change', () => applySettings())

export function useSettings() {
  useSyncExternalStore(subscribe, read)
  return getSettings()
}
