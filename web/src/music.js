// Background music, composed as it plays with the Web Audio API: no files to
// download and nobody else's recordings. Each track is a scale, a pace and a
// few instruments; the notes wander, so it never loops exactly.
import { getSettings, saveSetting, subscribe } from './settings.js'

// Semitones above the track's home note (pentatonic scales, as on a guqin).
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16]
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17]

export const TRACKS = [
  { id: 'stream', name: 'Mountain stream', root: 196, scale: MAJOR, beat: 0.9, busy: 0.55, voice: 'pluck', drone: true },
  { id: 'rain', name: 'Bamboo rain', root: 220, scale: MINOR, beat: 1.2, busy: 0.3, voice: 'bell', rain: true },
  { id: 'lantern', name: 'Evening lantern', root: 147, scale: MINOR, beat: 1.0, busy: 0.45, voice: 'pluck', pad: true },
  { id: 'tea', name: 'Morning tea', root: 262, scale: MAJOR, beat: 0.75, busy: 0.5, voice: 'flute', drone: true },
]
const LENGTH = 180 // seconds of each track before the next one

export const trackAfter = (id, step = 1) => {
  const at = TRACKS.findIndex((track) => track.id === id)
  return TRACKS[(at + step + TRACKS.length) % TRACKS.length].id
}

const VOICES = {
  // [waveform, attack, decay, loudness]
  pluck: ['triangle', 0.01, 2.2, 0.5],
  bell: ['sine', 0.01, 3.5, 0.4],
  flute: ['sine', 0.25, 1.6, 0.35],
}

let context = null
let playing = null // { master, timer, id, extras }

function tone(out, frequency, at, [wave, attack, decay, loud]) {
  const source = context.createOscillator()
  const gain = context.createGain()
  source.type = wave
  source.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.linearRampToValueAtTime(loud, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay)
  source.connect(gain).connect(out)
  source.start(at)
  source.stop(at + attack + decay)
}

// Soft rain: two seconds of noise, filtered and looped.
function rain(out) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1
  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  source.buffer = buffer
  source.loop = true
  filter.type = 'lowpass'
  filter.frequency.value = 900
  gain.gain.value = 0.07
  source.connect(filter).connect(gain).connect(out)
  source.start()
  return source
}

function begin(id) {
  const Audio = window.AudioContext ?? window.webkitAudioContext
  if (!Audio) return
  context ??= new Audio()
  context.resume()
  const track = TRACKS.find((t) => t.id === id) ?? TRACKS[0]
  const master = context.createGain()
  master.gain.value = 0
  master.gain.setTargetAtTime(getSettings().volume, context.currentTime, 0.8) // fade in
  master.connect(context.destination)

  const note = (step) => track.root * 2 ** (track.scale[step] / 12)
  let place = 2 // where the melody is on the scale
  let beat = 0
  let due = context.currentTime + 0.1
  const started = Date.now()
  const schedule = () => {
    if (Date.now() - started > LENGTH * 1000) {
      saveSetting('track', trackAfter(track.id))
      return
    }
    // Plan a little ahead, since timers are slow in a background tab.
    while (due < context.currentTime + 1.5) {
      if (beat % 8 === 0) {
        if (track.drone) tone(master, track.root / 2, due, ['sine', 2, track.beat * 8, 0.18])
        if (track.pad) for (const step of [0, 2, 3]) tone(master, note(step), due, ['sine', 2.5, track.beat * 7, 0.09])
      }
      if (Math.random() < track.busy || beat % 8 === 0) {
        // Mostly step to a neighbouring note, so it sounds like a tune.
        place = Math.max(0, Math.min(track.scale.length - 1, place + Math.floor(Math.random() * 5) - 2))
        tone(master, note(place), due, VOICES[track.voice])
      }
      due += track.beat
      beat += 1
    }
  }
  schedule()
  playing = { id: track.id, master, timer: setInterval(schedule, 250), rain: track.rain ? rain(master) : null }
}

function end() {
  if (!playing) return
  const { master, timer, rain: noise } = playing
  playing = null
  clearInterval(timer)
  master.gain.setTargetAtTime(0, context.currentTime, 0.2)
  setTimeout(() => {
    noise?.stop()
    master.disconnect()
  }, 900)
}

// Make what is heard match the settings.
function follow() {
  const { music, track, volume } = getSettings()
  if (!music) return end()
  if (playing?.id !== track) {
    end()
    begin(track)
  } else playing.master.gain.setTargetAtTime(volume, context.currentTime, 0.1)
}

// Call once when the app starts. Returns a function that stops listening.
export function startMusicControl() {
  const unsubscribe = subscribe(follow)
  // Browsers only allow sound after a click, so a saved "on" waits for one.
  const wake = () => (context?.state === 'suspended' ? context.resume() : follow())
  window.addEventListener('pointerdown', wake, { once: true })
  return () => {
    unsubscribe()
    window.removeEventListener('pointerdown', wake)
    end()
  }
}
