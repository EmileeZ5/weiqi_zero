import { afterEach, vi } from 'vitest'
import { TRACKS, startMusicControl, trackAfter } from './music.js'
import { saveSetting, getSettings } from './settings.js'

const node = () => {
  const self = {
    connect: () => self, disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    gain: param(), frequency: param(), Q: param(), type: '',
  }
  return self
}
const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() })
const made = []

class FakeAudio {
  currentTime = 0
  sampleRate = 100
  destination = {}
  state = 'running'
  resume = vi.fn()
  createOscillator = () => (made.push('tone'), node())
  createGain = node
  createBiquadFilter = node
  createBufferSource = () => (made.push('noise'), node())
  createBuffer = (_, length) => ({ getChannelData: () => new Float32Array(length) })
}

afterEach(() => {
  vi.useRealTimers()
  window.localStorage.clear()
})

test('music is off until you turn it on, then plays, and stops when turned off', () => {
  vi.useFakeTimers()
  window.AudioContext = FakeAudio
  const stop = startMusicControl()
  vi.advanceTimersByTime(2000)
  expect(made).toHaveLength(0)

  saveSetting('music', true)
  vi.advanceTimersByTime(2000)
  expect(made.length).toBeGreaterThan(0)

  saveSetting('music', false)
  const count = made.length
  vi.advanceTimersByTime(10_000)
  expect(made).toHaveLength(count)
  stop()
})

test('the playlist moves on by itself and comes round again', () => {
  vi.useFakeTimers()
  window.AudioContext = FakeAudio
  const stop = startMusicControl()
  saveSetting('music', true)
  vi.advanceTimersByTime(200_000)
  expect(getSettings().track).toBe(TRACKS[1].id)
  expect(trackAfter(TRACKS.at(-1).id)).toBe(TRACKS[0].id)
  stop()
})
