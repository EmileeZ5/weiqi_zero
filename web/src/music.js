// Background music: a short playlist, played one track after another.
// The recordings are by Kevin MacLeod (incompetech.com), free to use under
// Creative Commons: By Attribution 4.0 as long as he is credited, which the
// settings panel and the README do.
import { getSettings, saveSetting, subscribe } from './settings.js'

export const TRACKS = [
  { id: 'guzheng', name: 'Guzheng City', file: 'guzheng-city.mp3' },
  { id: 'shenyang', name: 'Shenyang', file: 'shenyang.mp3' },
  { id: 'ishikari', name: 'Ishikari Lore', file: 'ishikari-lore.mp3' },
  { id: 'ripples', name: 'Ripples', file: 'ripples.mp3' },
]

// The chosen track, or the first one if the saved choice no longer exists.
export const trackFor = (id) => TRACKS.find((track) => track.id === id) ?? TRACKS[0]

export const trackAfter = (id, step = 1) => {
  const at = TRACKS.indexOf(trackFor(id))
  return TRACKS[(at + step + TRACKS.length) % TRACKS.length].id
}

// Call once when the app starts. Returns a function that stops the music.
export function startMusicControl() {
  let player = null // made on first use, so nothing downloads while music is off
  let loaded = null

  // Make what is heard match the settings.
  function follow() {
    const { music, track, volume } = getSettings()
    if (!music) return player?.pause()
    if (!player) {
      player = new window.Audio()
      player.addEventListener('ended', () => saveSetting('track', trackAfter(getSettings().track)))
    }
    const wanted = trackFor(track)
    if (loaded !== wanted.id) {
      loaded = wanted.id
      player.src = `${import.meta.env.BASE_URL}music/${wanted.file}`
    }
    player.volume = volume
    // Browsers only allow sound after a click; the listener below tries again.
    if (player.paused) player.play()?.catch(() => {})
  }

  const unsubscribe = subscribe(follow)
  window.addEventListener('pointerdown', follow)
  return () => {
    unsubscribe()
    window.removeEventListener('pointerdown', follow)
    player?.pause()
  }
}
