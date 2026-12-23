// The "clack" of a stone on a wooden board, built from scratch with the Web
// Audio API, so there is no sound file to download or license.

const KEY = 'weiqi_muted'
let context = null

export const isMuted = () => localStorage.getItem(KEY) === 'yes'
export const setMuted = (muted) => localStorage.setItem(KEY, muted ? 'yes' : 'no')

// A sound that starts at `volume` and dies away over `length` seconds.
function fading(source, volume, length, filter) {
  const gain = context.createGain()
  const now = context.currentTime
  gain.gain.setValueAtTime(volume, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + length)
  const chain = filter ? source.connect(filter) : source
  chain.connect(gain).connect(context.destination)
  source.start(now)
  source.stop(now + length)
}

export function playClack() {
  const Audio = window.AudioContext ?? window.webkitAudioContext
  if (!Audio || isMuted()) return
  context ??= new Audio()
  context.resume()
  const pitch = 0.92 + Math.random() * 0.16 // no two stones sound quite alike

  // The sharp tap: a very short burst of noise.
  const noise = context.createBuffer(1, context.sampleRate * 0.03, context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 3
  }
  const tap = context.createBufferSource()
  tap.buffer = noise
  const bright = context.createBiquadFilter()
  bright.type = 'bandpass'
  bright.frequency.value = 3200 * pitch
  fading(tap, 0.9, 0.03, bright)

  // The wood ringing underneath: two quickly fading tones.
  for (const [frequency, volume, length] of [[420, 0.35, 0.11], [1150, 0.18, 0.06]]) {
    const tone = context.createOscillator()
    tone.frequency.value = frequency * pitch
    fading(tone, volume, length)
  }
}
